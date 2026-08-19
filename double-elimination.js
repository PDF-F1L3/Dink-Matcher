const $ = (selector) => document.querySelector(selector);

// The state is deliberately flat: rounds only describe how matches are displayed.
const state = { participants: [], matches: [], eliminated: [], champion: null, capacity: 0, rounds: { winners: [], losers: [], finals: [] } };

function escapeHtml(value) { const node = document.createElement('div'); node.textContent = value; return node.innerHTML; }
function showToast(message) { const toast = $('#toast'); toast.textContent = message; toast.classList.add('visible'); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2600); }
function nextPowerOfTwo(value) { return 2 ** Math.ceil(Math.log2(value)); }
function getMatch(id) { return state.matches.find((match) => match.id === id); }
function playerText(player) { return player ? `<span class="seed">#${player.seed}</span> ${escapeHtml(player.name)}` : 'Awaiting opponent'; }

function makeMatch(id, section, round, order, label, inputCount = 0) {
    const match = { id, section, round, order, label, players: [null, null], winner: null, completed: false, bye: false, void: false, incoming: inputCount, received: 0, routes: [] };
    state.matches.push(match);
    return match;
}

function connect(from, outcome, to, slot) {
    from.routes.push({ outcome, to: to.id, slot });
    to.incoming += 1;
}

function receive(match, slot, player) {
    match.players[slot] = player || null;
    match.received += 1;
    if (match.received === match.incoming) activate(match);
}

function send(match, outcome, player) {
    match.routes.filter((route) => route.outcome === outcome).forEach((route) => receive(getMatch(route.to), route.slot, player));
}

function activate(match) {
    if (match.completed || match.void) return;
    const players = match.players.filter(Boolean);
    if (players.length === 2) return;
    if (players.length === 1) {
        match.winner = players[0]; match.completed = true; match.bye = true;
        send(match, 'winner', match.winner);
        // A bye still resolves its loser route, otherwise a downstream LB match waits forever.
        send(match, 'loser', null);
    } else {
        match.void = true;
        send(match, 'winner', null);
        send(match, 'loser', null);
    }
}

function seedOrder(size) {
    let order = [1];
    for (let bracket = 2; bracket <= size; bracket *= 2) {
        const next = [];
        order.forEach((seed) => next.push(seed, bracket + 1 - seed));
        order = next;
    }
    return order;
}

function buildTournament(names) {
    const capacity = nextPowerOfTwo(names.length);
    const levels = Math.log2(capacity);
    Object.assign(state, { participants: names.map((name, index) => ({ id: index + 1, name, seed: index + 1, losses: 0 })), matches: [], eliminated: [], champion: null, capacity, rounds: { winners: [], losers: [], finals: [] } });

    // Winners bracket: seed order makes top seeds occupy the bye positions first.
    const placement = seedOrder(capacity);
    for (let round = 1; round <= levels; round += 1) {
        const matchCount = capacity / 2 ** round;
        const matches = Array.from({ length: matchCount }, (_, order) => makeMatch(`W${round}-${order}`, 'winners', round, order, round === levels ? 'Winners Final' : `Match ${order + 1}`));
        state.rounds.winners.push({ name: round === levels ? 'Winners Final' : `Winners Round ${round}`, matches });
        if (round === 1) {
            matches.forEach((match, index) => {
                match.incoming = 2; match.received = 2;
                match.players = [placement[index * 2], placement[index * 2 + 1]].map((seed) => state.participants[seed - 1] || null);
            });
        } else {
            const previous = state.rounds.winners[round - 2].matches;
            previous.forEach((source, index) => connect(source, 'winner', matches[Math.floor(index / 2)], index % 2));
        }
    }

    // Losers bracket alternates a consolidation (minor) round with a Winners drop-in (major) round.
    for (let lowerRound = 1; lowerRound <= 2 * (levels - 1); lowerRound += 1) {
        const stage = Math.ceil(lowerRound / 2);
        const count = capacity / 2 ** (stage + 1);
        const matches = Array.from({ length: count }, (_, order) => makeMatch(`L${lowerRound}-${order}`, 'losers', lowerRound, order, lowerRound === 2 * (levels - 1) ? 'Losers Final' : `Match ${order + 1}`));
        state.rounds.losers.push({ name: lowerRound === 2 * (levels - 1) ? 'Losers Final' : `Losers Round ${lowerRound}`, matches });
    }

    if (levels > 1) {
        const firstLower = state.rounds.losers[0].matches;
        // Only played Winners R1 matches can produce a first-loss player.  Compact those
        // routes before pairing them so byes never split two real losses into separate LB byes.
        const firstRoundLosers = state.rounds.winners[0].matches.filter((source) => source.players.filter(Boolean).length === 2);
        firstRoundLosers.forEach((source, index) => connect(source, 'loser', firstLower[Math.floor(index / 2)], index % 2));
        for (let stage = 1; stage <= levels - 1; stage += 1) {
            const major = state.rounds.losers[stage * 2 - 1].matches;
            const winnerRound = state.rounds.winners[stage].matches;
            const prior = state.rounds.losers[stage * 2 - 2].matches;
            prior.forEach((source, index) => connect(source, 'winner', major[index], 0));
            winnerRound.forEach((source, index) => connect(source, 'loser', major[index], 1));
            if (stage < levels - 1) {
                const nextMinor = state.rounds.losers[stage * 2].matches;
                major.forEach((source, index) => connect(source, 'winner', nextMinor[Math.floor(index / 2)], index % 2));
            }
        }
    }

    const grandFinal = makeMatch('GF1', 'finals', 1, 0, 'Grand Final');
    state.rounds.finals.push({ name: 'Grand Finals', matches: [grandFinal] });
    connect(state.rounds.winners[levels - 1].matches[0], 'winner', grandFinal, 0);
    const lowerChampion = levels === 1 ? state.rounds.winners[0].matches[0] : state.rounds.losers.at(-1).matches[0];
    // A two-player tournament has no separate losers match: the WB final loser is its LB finalist.
    connect(lowerChampion, levels === 1 ? 'loser' : 'winner', grandFinal, 1);

    // Empty LB-R1 cards must resolve as voids too, so their downstream major-round slots do not wait forever.
    state.rounds.losers[0]?.matches.filter((match) => match.incoming === 0).forEach(activate);
    state.rounds.winners[0].matches.forEach(activate);
}

function eliminate(player) {
    if (!player || state.eliminated.some((entry) => entry.id === player.id)) return;
    state.eliminated.push(player);
}

function completeMatch(match, winnerIndex) {
    if (!match || match.completed || match.players.filter(Boolean).length !== 2 || state.champion) return;
    const winner = match.players[winnerIndex];
    const loser = match.players[1 - winnerIndex];
    match.winner = winner; match.completed = true;

    if (match.id === 'GF1') {
        if (winnerIndex === 0) { state.champion = winner; eliminate(loser); showToast(`${winner.name} is the champion!`); }
        else {
            loser.losses += 1; // The formerly undefeated finalist now has one loss; both are tied at one.
            const reset = makeMatch('GF2', 'finals', 1, 1, 'Grand Final — Bracket Reset', 2);
            reset.players = [...match.players]; reset.received = 2;
            state.rounds.finals[0].matches.push(reset);
            showToast('Bracket reset triggered. Play the deciding final.');
        }
    } else if (match.id === 'GF2') {
        state.champion = winner; eliminate(loser); showToast(`${winner.name} is the champion!`);
    } else {
        loser.losses += 1;
        if (loser.losses >= 2) eliminate(loser);
        send(match, 'winner', winner);
        send(match, 'loser', loser.losses >= 2 ? null : loser);
    }
    render();
}

function statusFor(match) {
    if (match.void) return 'Not required';
    if (match.bye) return 'Bye — advanced';
    if (match.completed) return 'Completed';
    if (match.received === match.incoming && match.players.filter(Boolean).length === 2) return 'In progress';
    return 'Pending';
}

function matchMarkup(match) {
    const active = !match.completed && !match.void && !state.champion && match.received === match.incoming && match.players.filter(Boolean).length === 2;
    const cls = [match.completed ? 'completed' : '', match.bye ? 'bye-match' : '', active ? 'in-progress' : '', match.void ? 'void-match' : ''].filter(Boolean).join(' ');
    const slots = match.bye ? match.players.map((player, index) => ({ player, index })).filter(({ player }) => player) : match.players.map((player, index) => ({ player, index }));
    return `<div class="elimination-match ${cls}"><div class="match-label">${escapeHtml(match.label)}</div><div class="match-status">${statusFor(match)}</div>${slots.map(({ player, index }) => {
        if (!player) return '<div class="bracket-slot">Awaiting opponent</div>';
        const isByeAdvance = match.bye && match.winner === player;
        return `<button class="winner-button ${match.winner === player && !isByeAdvance ? 'winner' : ''} ${isByeAdvance ? 'advanced' : ''}" type="button" data-match="${match.id}" data-player="${index}" ${active ? '' : 'disabled'}>${playerText(player)}${match.winner === player ? `<span>${isByeAdvance ? 'Advanced' : 'Winner'}</span>` : ''}</button>`;
    }).join('')}</div>`;
}
function roundCard(round) { const played = round.matches.filter((match) => match.completed).length; return `<article class="round-card"><header><span>${round.name.toUpperCase()}</span><b>${played}/${round.matches.length} COMPLETE</b></header><div class="match-list">${round.matches.map(matchMarkup).join('')}</div></article>`; }

function render() {
    const active = state.participants.length > 0;
    $('#entrantCount').textContent = `${state.participants.length} ${state.participants.length === 1 ? 'player' : 'players'}`;
    $('#bracketMeta').textContent = active ? `${state.participants.length} entrants | ${state.capacity}-slot tree | ${2 * state.participants.length - 2}–${2 * state.participants.length - 1} matches` : '';
    $('#bracketHeading').textContent = state.champion ? 'Tournament complete' : 'Tournament bracket';
    $('#eliminatedList').innerHTML = state.eliminated.length ? `<p class="eyebrow">ELIMINATED</p><div>${state.eliminated.map((player) => `<span>#${player.seed} ${escapeHtml(player.name)}</span>`).join('')}</div>` : '';
    const banner = $('#championBanner'); banner.hidden = !state.champion; banner.innerHTML = state.champion ? `<span>CHAMPION</span><strong>${escapeHtml(state.champion.name)}</strong>` : '';
    if (!active) { $('#bracketContent').innerHTML = '<div class="empty-state"><div class="empty-icon">+</div><h3>Create your bracket</h3><p>Add at least two competitors to begin double elimination.</p></div>'; return; }
    $('#bracketContent').innerHTML = `<section class="bracket-section winners-section"><h3>Winners Bracket</h3><div class="round-grid elimination-round-grid" style="--rounds:${state.rounds.winners.length}">${state.rounds.winners.map(roundCard).join('')}</div></section>${state.rounds.losers.length ? `<section class="bracket-section losers-section"><h3>Losers Bracket</h3><div class="round-grid elimination-round-grid" style="--rounds:${state.rounds.losers.length}">${state.rounds.losers.map(roundCard).join('')}</div></section>` : ''}<section class="bracket-section finals-section"><h3>Grand Finals</h3><div class="round-grid finals-round-grid">${state.rounds.finals.map(roundCard).join('')}</div></section>`;
}

$('#bracketContent').addEventListener('click', (event) => {
    const button = event.target.closest('.winner-button:not([disabled])');
    if (button) completeMatch(getMatch(button.dataset.match), Number(button.dataset.player));
});
$('#bracketForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const entrants = $('#entrantInput').value.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
    if (entrants.length < 2 || entrants.length > 32) { showToast('Enter between two and 32 competitors.'); return; }
    if (new Set(entrants.map((name) => name.toLowerCase())).size !== entrants.length) { showToast('Each competitor name must be unique.'); return; }
    buildTournament(entrants); render(); showToast(`Double-elimination bracket created for ${entrants.length} competitors.`);
});
$('#resetButton').addEventListener('click', () => { Object.assign(state, { participants: [], matches: [], eliminated: [], champion: null, capacity: 0, rounds: { winners: [], losers: [], finals: [] } }); $('#entrantInput').value = ''; render(); showToast('Tournament reset.'); });
render();
