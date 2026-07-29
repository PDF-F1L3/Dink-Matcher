const tabs = [{ id: crypto.randomUUID(), name: 'New tournament', entrants: [], rounds: [], byes: [], currentRound: 0, champion: null }];
let activeTabId = tabs[0].id;
let editingTabId = null;

const $ = (selector) => document.querySelector(selector);
const icons = {
    pencil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.7 5.3 4 4M5 19l3.2-.7L19.4 7.1a2.8 2.8 0 0 0-4-4L4.2 14.3 3.5 18.5 5 19Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16m-10 4v5m4-5v5M9 7l1-3h4l1 3m-9 0 1 13h10l1-13"/></svg>'
};

function activeTab() { return tabs.find((tab) => tab.id === activeTabId); }

function escapeHtml(value) {
    const element = document.createElement('div');
    element.textContent = value;
    return element.innerHTML;
}

function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2600);
}

function nextPowerOfTwo(value) { return 2 ** Math.ceil(Math.log2(value)); }

function roundName(index, totalRounds) {
    const remaining = totalRounds - index;
    if (remaining === 1) return 'Final';
    if (remaining === 2) return 'Semi-finals';
    if (remaining === 3) return 'Quarter-finals';
    return `Round ${index + 1}`;
}

function editTabName(tab) { editingTabId = tab.id; render(); }

function saveTabName(tab, value) {
    if (value.trim()) tab.name = value.trim();
    editingTabId = null;
    render();
}

function deleteTab(tab) {
    if (tabs.length === 1) { showToast('Keep at least one tournament tab.'); return; }
    if (!window.confirm(`Delete "${tab.name}" and its bracket?`)) return;
    const index = tabs.indexOf(tab);
    tabs.splice(index, 1);
    activeTabId = tabs[Math.max(0, index - 1)].id;
    render();
    showToast('Tournament tab deleted.');
}

function renderTabs() {
    $('#tabCount').textContent = tabs.length;
    $('#tabList').innerHTML = tabs.map((tab) => `
        <div class="tab-item ${tab.id === activeTabId ? 'active' : ''}" data-tab-id="${tab.id}">
            ${editingTabId === tab.id ? `<input class="tab-name-input" value="${escapeHtml(tab.name)}" maxlength="50" aria-label="Tournament name">` : `<button class="tab-name" type="button" title="Double-click to rename">${escapeHtml(tab.name)}</button>`}
            <div class="tab-actions">
                <button class="tab-action" type="button" data-action="edit" aria-label="Edit ${escapeHtml(tab.name)}" title="Edit name">${icons.pencil}</button>
                <button class="tab-action delete" type="button" data-action="delete" aria-label="Delete ${escapeHtml(tab.name)}" title="Delete tab">${icons.trash}</button>
            </div>
        </div>`).join('');

    document.querySelectorAll('.tab-item').forEach((item) => {
        const tab = tabs.find((entry) => entry.id === item.dataset.tabId);
        const tabName = item.querySelector('.tab-name');
        if (tabName) {
            tabName.addEventListener('click', () => { activeTabId = tab.id; render(); });
            tabName.addEventListener('dblclick', () => editTabName(tab));
        }
        const nameInput = item.querySelector('.tab-name-input');
        if (nameInput) {
            nameInput.focus();
            nameInput.select();
            nameInput.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') saveTabName(tab, nameInput.value);
                if (event.key === 'Escape') { editingTabId = null; render(); }
            });
            nameInput.addEventListener('blur', () => saveTabName(tab, nameInput.value));
        }
        item.querySelector('[data-action="edit"]').addEventListener('click', () => editTabName(tab));
        item.querySelector('[data-action="delete"]').addEventListener('click', () => deleteTab(tab));
    });
}

function createBracket(tab, entrants) {
    const byes = nextPowerOfTwo(entrants.length) - entrants.length;
    const firstRoundPlayers = entrants.slice(byes);
    const firstRound = [];
    for (let index = 0; index < firstRoundPlayers.length; index += 2) {
        firstRound.push({ players: [firstRoundPlayers[index], firstRoundPlayers[index + 1]], winner: null });
    }
    tab.entrants = entrants;
    tab.rounds = [firstRound];
    tab.currentRound = 0;
    tab.champion = null;
    tab.byes = entrants.slice(0, byes);
}

function advanceRound(tab) {
    const winners = tab.rounds[tab.currentRound].map((match) => match.winner);
    const advancing = [...tab.byes, ...winners];
    tab.byes = [];
    if (advancing.length === 1) { tab.champion = advancing[0]; return; }
    const nextRound = [];
    for (let index = 0; index < advancing.length; index += 2) {
        nextRound.push({ players: [advancing[index], advancing[index + 1]], winner: null });
    }
    tab.rounds.push(nextRound);
    tab.currentRound += 1;
}

function renderBracket(tab) {
    const hasTournament = tab.entrants.length > 0;
    const totalRounds = hasTournament ? Math.ceil(Math.log2(nextPowerOfTwo(tab.entrants.length))) : 0;
    $('#entrantCount').textContent = `${tab.entrants.length} ${tab.entrants.length === 1 ? 'player' : 'players'}`;
    $('#entrantInput').value = tab.entrants.join('\n');
    $('#bracketMeta').textContent = hasTournament ? `${totalRounds} ${totalRounds === 1 ? 'round' : 'rounds'}` : '';
    $('#bracketHeading').textContent = tab.champion ? 'Tournament complete' : 'Tournament bracket';
    const banner = $('#championBanner');
    banner.hidden = !tab.champion;
    banner.innerHTML = tab.champion ? `<span>CHAMPION</span><strong>${escapeHtml(tab.champion)}</strong>` : '';

    if (!hasTournament) {
        $('#bracketContent').innerHTML = '<div class="empty-state"><div class="empty-icon">+</div><h3>Create your bracket</h3><p>Add at least two competitors to generate the opening round.</p></div>';
        return;
    }

    $('#bracketContent').innerHTML = `<div class="round-grid elimination-round-grid">${tab.rounds.map((round, roundIndex) => {
        const isCurrent = roundIndex === tab.currentRound && !tab.champion;
        return `<article class="round-card ${isCurrent ? 'current-round' : ''}"><header><span>${roundName(roundIndex, totalRounds).toUpperCase()}</span><b>${isCurrent ? 'IN PROGRESS' : 'COMPLETED'}</b></header><div class="match-list">${round.map((match, matchIndex) => {
            const isComplete = Boolean(match.winner);
            return `<div class="elimination-match ${isComplete ? 'completed' : ''}"><div class="match-status">${isComplete ? 'Completed' : isCurrent ? 'In progress' : 'Pending'}</div>${match.players.map((player, playerIndex) => `<button type="button" class="winner-button ${match.winner === player ? 'winner' : ''}" data-round="${roundIndex}" data-match="${matchIndex}" data-player-index="${playerIndex}" ${isCurrent && !isComplete ? '' : 'disabled'}>${escapeHtml(player)}${match.winner === player ? '<span>Winner</span>' : ''}</button>`).join('')}</div>`;
        }).join('')}</div></article>`;
    }).join('')}${tab.currentRound === 0 && tab.byes.length ? `<article class="round-card bye-card"><header><span>ROUND 1 BYES</span><b>AUTO-ADVANCE</b></header><div class="match-list">${tab.byes.map((player) => `<div class="match bye"><span>${escapeHtml(player)}</span><em>BYE TO ROUND 2</em></div>`).join('')}</div></article>` : ''}</div>`;

    document.querySelectorAll('.winner-button:not([disabled])').forEach((button) => {
        button.addEventListener('click', () => declareWinner(Number(button.dataset.round), Number(button.dataset.match), Number(button.dataset.playerIndex)));
    });
}

function declareWinner(roundIndex, matchIndex, playerIndex) {
    const tab = activeTab();
    const match = tab.rounds[roundIndex][matchIndex];
    if (match.winner || roundIndex !== tab.currentRound) return;
    match.winner = match.players[playerIndex];
    if (tab.rounds[roundIndex].every((entry) => entry.winner)) {
        advanceRound(tab);
        showToast(tab.champion ? `${tab.champion} is the champion!` : 'Round complete. Next round is ready.');
    }
    render();
}

function render() {
    const tab = activeTab();
    $('#titleRow').innerHTML = `<h1 id="tournamentTitle" title="Double-click to rename">${escapeHtml(tab.name)}</h1><button class="icon-button" id="editTitleButton" type="button" aria-label="Edit tournament name" title="Edit name">${icons.pencil}</button>`;
    $('#editTitleButton').addEventListener('click', () => editTabName(tab));
    $('#tournamentTitle').addEventListener('dblclick', () => editTabName(tab));
    renderTabs();
    renderBracket(tab);
}

$('#bracketForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const entrants = $('#entrantInput').value.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
    if (entrants.length < 2) { showToast('Add at least two competitors to create a bracket.'); return; }
    if (new Set(entrants.map((name) => name.toLowerCase())).size !== entrants.length) { showToast('Each competitor name must be unique.'); return; }
    createBracket(activeTab(), entrants);
    render();
    showToast(`Bracket created for ${entrants.length} competitors.`);
});

$('#resetButton').addEventListener('click', () => {
    const tab = activeTab();
    tab.entrants = [];
    tab.rounds = [];
    tab.byes = [];
    tab.currentRound = 0;
    tab.champion = null;
    render();
    showToast('Tournament reset.');
});

$('#addTabButton').addEventListener('click', () => {
    const tab = { id: crypto.randomUUID(), name: `Tournament ${tabs.length + 1}`, entrants: [], rounds: [], byes: [], currentRound: 0, champion: null };
    tabs.push(tab);
    activeTabId = tab.id;
    render();
    showToast('New tournament tab created.');
});

render();
