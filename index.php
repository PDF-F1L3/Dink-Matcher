<!DOCTYPE html>
<html lang="en">
<?php include 'includes/header.php'; ?>
<body>
    <main class="app-shell">
        <aside class="sidebar" aria-label="Tournament tabs">
            <div class="brand">
                <img class="brand-mark" src="assets/finalball.png" alt="" aria-hidden="true">
                <span>Dink Matchmaker</span>
            </div>

            <div class="sidebar-heading">
                <span>TOURNAMENTS</span>
                <span class="tab-count" id="tabCount">1</span>
            </div>
            <nav class="tab-list" id="tabList" aria-label="Tournament list"></nav>
            <button class="add-tab-button" id="addTabButton" type="button">
                <span aria-hidden="true">+</span> Add new tab
            </button>
            <p class="sidebar-note">Schedules are saved separately in every tournament tab.</p>
        </aside>

        <section class="workspace">
            <header class="topbar">
                <div>
                    <p class="eyebrow">TOURNAMENT WORKSPACE</p>
                    <div class="title-row" id="titleRow"></div>
                </div>
                <div class="topbar-actions">
                    <a class="mode-link" href="single-elimination.html">Single Elimination Mode</a>
                    <div class="status-pill"><span></span> Ready to schedule</div>
                </div>
            </header>

            <div class="content-grid">
                <section class="panel players-panel">
                    <div class="panel-header">
                        <div>
                            <p class="eyebrow">PARTICIPANTS</p>
                            <h2>Players &amp; teams</h2>
                        </div>
                        <span class="player-count" id="playerCount">0 players</span>
                    </div>
                    <p class="panel-description">Add the names of every competitor, then generate a complete round-robin schedule.</p>
                    <form class="add-player-form" id="addPlayerForm" autocomplete="off">
                        <label class="sr-only" for="playerInput">Player or team name</label>
                        <input id="playerInput" type="text" maxlength="50" placeholder="Enter player or team name">
                        <button class="primary-button compact" type="submit">Add player</button>
                    </form>
                    <div class="player-list" id="playerList"></div>
                    <p class="input-hint">Press Enter to add quickly. You need at least 2 players.</p>
                    <button class="primary-button generate-button" id="generateButton" type="button">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v5m0 8v5M3 12h5m8 0h5M5.6 5.6l3.5 3.5m5.8 5.8 3.5 3.5m0-12.7-3.5 3.5m-5.8 5.8-3.5 3.5"/></svg>
                        Generate schedule
                    </button>
                </section>

                <section class="panel schedule-panel">
                    <div class="panel-header">
                        <div>
                            <p class="eyebrow">MATCHMAKING</p>
                            <h2>Generated rounds</h2>
                        </div>
                        <span class="round-count" id="roundCount"></span>
                    </div>
                    <div class="schedule-content" id="scheduleContent"></div>
                </section>
            </div>
        </section>
    </main>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <script src="main.js"></script>
</body>
</html>
