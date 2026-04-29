/* ═══════════════════════════════════════════════
   Movie Rating Prediction — Dashboard Logic
   ═══════════════════════════════════════════════ */

(function () {
    "use strict";

    // ─── Chart.js Global Defaults ───
    Chart.defaults.color = "#94a3b8";
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.plugins.legend.display = false;
    Chart.defaults.plugins.tooltip.backgroundColor = "rgba(10,10,20,0.92)";
    Chart.defaults.plugins.tooltip.borderColor = "rgba(245,158,11,0.25)";
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.cornerRadius = 10;
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.titleFont = { weight: "700", size: 13 };
    Chart.defaults.plugins.tooltip.bodyFont = { size: 12 };
    Chart.defaults.scale.grid = { color: "rgba(255,255,255,0.04)" };
    Chart.defaults.scale.border = { color: "rgba(255,255,255,0.06)" };
    Chart.defaults.elements.point.radius = 3;
    Chart.defaults.elements.point.hoverRadius = 6;

    const COLORS = {
        amber: "#f59e0b",
        red: "#ef4444",
        orange: "#f97316",
        blue: "#3b82f6",
        cyan: "#06b6d4",
        emerald: "#10b981",
        purple: "#8b5cf6",
        pink: "#ec4899",
        sky: "#0ea5e9",
        lime: "#84cc16",
        teal: "#14b8a6",
        indigo: "#6366f1",
    };

    const PALETTE = [
        COLORS.amber, COLORS.red, COLORS.blue, COLORS.emerald,
        COLORS.purple, COLORS.cyan, COLORS.pink, COLORS.orange,
        COLORS.sky, COLORS.lime, COLORS.teal, COLORS.indigo,
    ];

    let DATA = null;

    // ─── Navigation ───
    document.querySelectorAll(".nav-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            const sectionId = btn.dataset.section;
            document.querySelectorAll(".section").forEach((s) => s.classList.remove("active"));
            document.getElementById("section-" + sectionId).classList.add("active");
        });
    });

    // ─── Load Data ───
    fetch("dashboard_data.json")
        .then((r) => r.json())
        .then((data) => {
            DATA = data;
            renderAll();
        })
        .catch((err) => console.error("Failed to load dashboard data:", err));

    function renderAll() {
        renderKPIs();
        renderRatingDistribution();
        renderGenreRating();
        renderYearTrend();
        renderModelTable();
        renderModelBar();
        renderFeatureImportance();
        renderActualVsPredicted();
        renderResiduals();
        renderDurationVsRating();
        renderVotesVsRating();
        renderGenreCounts();
        renderLeaderboards();
        renderFindings();
    }

    // ─── KPIs ───
    function renderKPIs() {
        const s = DATA.summary;
        animateNumber("kpi-total-movies", s.total_movies, 0, "", "");
        animateNumber("kpi-avg-rating", s.avg_rating, 2, "", " / 10");
        document.getElementById("kpi-best-model").textContent = s.best_model;
        animateNumber("kpi-r2-value", s.best_r2, 4, "", "");
    }

    function animateNumber(id, target, decimals, prefix, suffix) {
        const el = document.getElementById(id);
        const start = 0;
        const duration = 1200;
        const startTime = performance.now();

        function update(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const value = start + (target - start) * eased;
            el.textContent = prefix + value.toFixed(decimals) + suffix;
            if (progress < 1) requestAnimationFrame(update);
        }

        requestAnimationFrame(update);
    }

    // ─── Rating Distribution ───
    function renderRatingDistribution() {
        const d = DATA.rating_distribution;
        new Chart(document.getElementById("chart-rating-dist"), {
            type: "bar",
            data: {
                labels: d.map((b) => b.bin_start.toFixed(1)),
                datasets: [{
                    data: d.map((b) => b.count),
                    backgroundColor: d.map((_, i) => {
                        const t = i / (d.length - 1);
                        return `rgba(${Math.round(245 - t * 6)}, ${Math.round(158 - t * 90)}, ${Math.round(11 + t * 57)}, 0.75)`;
                    }),
                    borderColor: d.map((_, i) => {
                        const t = i / (d.length - 1);
                        return `rgba(${Math.round(245 - t * 6)}, ${Math.round(158 - t * 90)}, ${Math.round(11 + t * 57)}, 1)`;
                    }),
                    borderWidth: 1,
                    borderRadius: 4,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    tooltip: {
                        callbacks: {
                            title: (items) => {
                                const i = items[0].dataIndex;
                                return `Rating: ${d[i].bin_start.toFixed(1)} – ${d[i].bin_end.toFixed(1)}`;
                            },
                            label: (item) => `Count: ${item.raw}`,
                        },
                    },
                },
                scales: {
                    x: { title: { display: true, text: "Rating", color: "#64748b" } },
                    y: { title: { display: true, text: "Count", color: "#64748b" } },
                },
            },
        });
    }

    // ─── Genre Average Rating ───
    function renderGenreRating() {
        const d = DATA.genre_avg_rating.slice(0, 15);
        new Chart(document.getElementById("chart-genre-rating"), {
            type: "bar",
            data: {
                labels: d.map((g) => g.genre),
                datasets: [{
                    data: d.map((g) => g.avg_rating),
                    backgroundColor: d.map((_, i) => PALETTE[i % PALETTE.length] + "cc"),
                    borderColor: d.map((_, i) => PALETTE[i % PALETTE.length]),
                    borderWidth: 1,
                    borderRadius: 6,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: "y",
                scales: {
                    x: {
                        min: 0,
                        max: 10,
                        title: { display: true, text: "Average Rating", color: "#64748b" },
                    },
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: (item) => {
                                const g = d[item.dataIndex];
                                return `Avg: ${g.avg_rating}  |  Movies: ${g.count}`;
                            },
                        },
                    },
                },
            },
        });
    }

    // ─── Year Trend ───
    function renderYearTrend() {
        const d = DATA.year_avg_rating;
        new Chart(document.getElementById("chart-year-trend"), {
            type: "line",
            data: {
                labels: d.map((y) => y.year),
                datasets: [{
                    data: d.map((y) => y.avg_rating),
                    borderColor: COLORS.amber,
                    backgroundColor: "rgba(245,158,11,0.08)",
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: COLORS.amber,
                    pointBorderColor: "#0a0a0f",
                    pointBorderWidth: 2,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { title: { display: true, text: "Year", color: "#64748b" } },
                    y: {
                        title: { display: true, text: "Average Rating", color: "#64748b" },
                        suggestedMin: 4,
                        suggestedMax: 8,
                    },
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: (item) => {
                                const yr = d[item.dataIndex];
                                return `Rating: ${yr.avg_rating}  |  Movies: ${yr.count}`;
                            },
                        },
                    },
                },
            },
        });
    }

    // ─── Model Comparison Table ───
    function renderModelTable() {
        const mc = DATA.model_comparison;
        const bestR2 = Math.max(...Object.values(mc).map((m) => m.R2));
        const tbody = document.getElementById("model-table-body");
        tbody.innerHTML = "";

        Object.entries(mc).forEach(([name, m]) => {
            const isBest = m.R2 === bestR2;
            const pct = ((m.R2 / bestR2) * 100).toFixed(0);
            const tr = document.createElement("tr");
            if (isBest) tr.classList.add("best-row");
            tr.innerHTML = `
                <td class="model-name">${name}${isBest ? ' <span style="color:#f59e0b;font-size:0.7rem;">★ BEST</span>' : ""}</td>
                <td>${m.MAE.toFixed(4)}</td>
                <td>${m.RMSE.toFixed(4)}</td>
                <td>${m.R2.toFixed(4)}</td>
                <td>${m.CV_R2_Mean.toFixed(4)}</td>
                <td>±${m.CV_R2_Std.toFixed(4)}</td>
                <td>
                    <div class="perf-bar-wrapper">
                        <div class="perf-bar" style="width:${pct}%"></div>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    // ─── Model R² Bar Chart ───
    function renderModelBar() {
        const mc = DATA.model_comparison;
        const names = Object.keys(mc);
        const r2s = names.map((n) => mc[n].R2);
        const bestR2 = Math.max(...r2s);

        new Chart(document.getElementById("chart-model-bar"), {
            type: "bar",
            data: {
                labels: names,
                datasets: [{
                    label: "R² Score",
                    data: r2s,
                    backgroundColor: r2s.map((v) => v === bestR2 ? "rgba(245,158,11,0.8)" : "rgba(59,130,246,0.5)"),
                    borderColor: r2s.map((v) => v === bestR2 ? "#f59e0b" : "#3b82f6"),
                    borderWidth: 1.5,
                    borderRadius: 8,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        min: 0,
                        max: 1,
                        title: { display: true, text: "R² Score", color: "#64748b" },
                    },
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: (item) => `R² = ${item.raw.toFixed(4)}`,
                        },
                    },
                },
            },
        });
    }

    // ─── Feature Importance ───
    function renderFeatureImportance() {
        const d = DATA.feature_importance.slice(0, 15);
        new Chart(document.getElementById("chart-feat-imp"), {
            type: "bar",
            data: {
                labels: d.map((f) => f.feature.replace(/_/g, " ").replace("genre ", "")),
                datasets: [{
                    data: d.map((f) => f.importance),
                    backgroundColor: d.map((_, i) => {
                        const t = i / (d.length - 1);
                        return `rgba(245, ${Math.round(158 - t * 120)}, ${Math.round(11 + t * 120)}, 0.7)`;
                    }),
                    borderColor: d.map((_, i) => {
                        const t = i / (d.length - 1);
                        return `rgba(245, ${Math.round(158 - t * 120)}, ${Math.round(11 + t * 120)}, 1)`;
                    }),
                    borderWidth: 1,
                    borderRadius: 5,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: "y",
                scales: {
                    x: { title: { display: true, text: "Importance", color: "#64748b" } },
                },
            },
        });
    }

    // ─── Actual vs Predicted ───
    function renderActualVsPredicted() {
        const d = DATA.actual_vs_predicted;
        const minVal = 1;
        const maxVal = 10;

        new Chart(document.getElementById("chart-actual-pred"), {
            type: "scatter",
            data: {
                datasets: [
                    {
                        label: "Predictions",
                        data: d.map((p) => ({ x: p.actual, y: p.predicted })),
                        backgroundColor: "rgba(245, 158, 11, 0.45)",
                        borderColor: "rgba(245, 158, 11, 0.8)",
                        borderWidth: 1,
                        pointRadius: 3.5,
                    },
                    {
                        label: "Perfect Line",
                        data: [{ x: minVal, y: minVal }, { x: maxVal, y: maxVal }],
                        type: "line",
                        borderColor: "rgba(239, 68, 68, 0.6)",
                        borderDash: [6, 4],
                        borderWidth: 2,
                        pointRadius: 0,
                        fill: false,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: true, labels: { usePointStyle: true, pointStyle: "circle", padding: 16 } },
                    tooltip: {
                        callbacks: {
                            label: (item) => `Actual: ${item.raw.x}  →  Predicted: ${item.raw.y}`,
                        },
                    },
                },
                scales: {
                    x: { title: { display: true, text: "Actual Rating", color: "#64748b" }, min: minVal, max: maxVal },
                    y: { title: { display: true, text: "Predicted Rating", color: "#64748b" }, min: minVal, max: maxVal },
                },
            },
        });
    }

    // ─── Residual Plot ───
    function renderResiduals() {
        const d = DATA.residuals;
        new Chart(document.getElementById("chart-residuals"), {
            type: "scatter",
            data: {
                datasets: [
                    {
                        label: "Residuals",
                        data: d.map((p) => ({ x: p.predicted, y: p.residual })),
                        backgroundColor: "rgba(139, 92, 246, 0.45)",
                        borderColor: "rgba(139, 92, 246, 0.8)",
                        borderWidth: 1,
                        pointRadius: 3.5,
                    },
                    {
                        label: "Zero Line",
                        data: [{ x: 1, y: 0 }, { x: 10, y: 0 }],
                        type: "line",
                        borderColor: "rgba(239, 68, 68, 0.5)",
                        borderDash: [6, 4],
                        borderWidth: 2,
                        pointRadius: 0,
                        fill: false,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: true, labels: { usePointStyle: true, pointStyle: "circle", padding: 16 } },
                },
                scales: {
                    x: { title: { display: true, text: "Predicted Rating", color: "#64748b" } },
                    y: { title: { display: true, text: "Residual (Actual - Predicted)", color: "#64748b" } },
                },
            },
        });
    }

    // ─── Duration vs Rating ───
    function renderDurationVsRating() {
        const d = DATA.duration_vs_rating;
        new Chart(document.getElementById("chart-duration"), {
            type: "scatter",
            data: {
                datasets: [{
                    label: "Movies",
                    data: d.map((p) => ({ x: p.duration, y: p.rating })),
                    backgroundColor: "rgba(6, 182, 212, 0.4)",
                    borderColor: "rgba(6, 182, 212, 0.7)",
                    borderWidth: 1,
                    pointRadius: 3,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { title: { display: true, text: "Duration (min)", color: "#64748b" } },
                    y: { title: { display: true, text: "Rating", color: "#64748b" }, min: 1, max: 10 },
                },
            },
        });
    }

    // ─── Votes vs Rating ───
    function renderVotesVsRating() {
        const d = DATA.votes_vs_rating;
        new Chart(document.getElementById("chart-votes"), {
            type: "scatter",
            data: {
                datasets: [{
                    label: "Movies",
                    data: d.map((p) => ({ x: p.votes, y: p.rating })),
                    backgroundColor: "rgba(16, 185, 129, 0.4)",
                    borderColor: "rgba(16, 185, 129, 0.7)",
                    borderWidth: 1,
                    pointRadius: 3,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: {
                        type: "logarithmic",
                        title: { display: true, text: "Votes (log scale)", color: "#64748b" },
                    },
                    y: { title: { display: true, text: "Rating", color: "#64748b" }, min: 1, max: 10 },
                },
            },
        });
    }

    // ─── Genre Movie Counts ───
    function renderGenreCounts() {
        const d = DATA.genre_counts;
        new Chart(document.getElementById("chart-genre-counts"), {
            type: "bar",
            data: {
                labels: d.map((g) => g.genre),
                datasets: [{
                    data: d.map((g) => g.count),
                    backgroundColor: d.map((_, i) => PALETTE[i % PALETTE.length] + "99"),
                    borderColor: d.map((_, i) => PALETTE[i % PALETTE.length]),
                    borderWidth: 1,
                    borderRadius: 5,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: "y",
                scales: {
                    x: { title: { display: true, text: "Number of Movies", color: "#64748b" } },
                },
            },
        });
    }

    // ─── Leaderboards ───
    function renderLeaderboards() {
        renderLeaderboard("leaderboard-directors", DATA.top_directors, "director", "movies");
        renderLeaderboard("leaderboard-actors", DATA.top_actors, "actor", "movies");
    }

    function renderLeaderboard(containerId, items, nameKey, metaKey) {
        const container = document.getElementById(containerId);
        container.innerHTML = "";
        items.forEach((item, i) => {
            const rankClass = i === 0 ? "gold" : i === 1 ? "silver" : i === 2 ? "bronze" : "normal";
            const div = document.createElement("div");
            div.className = "leaderboard-item";
            div.innerHTML = `
                <div class="lb-rank ${rankClass}">${i + 1}</div>
                <div class="lb-info">
                    <div class="lb-name">${item[nameKey]}</div>
                    <div class="lb-meta">${item[metaKey]} movie${item[metaKey] > 1 ? "s" : ""}</div>
                </div>
                <div class="lb-rating">${item.avg_rating.toFixed(1)}</div>
            `;
            container.appendChild(div);
        });
    }

    // ─── Findings ───
    function renderFindings() {
        const s = DATA.summary;
        const findings = [
            {
                icon: "🎯",
                bg: "rgba(245,158,11,0.1)",
                title: "Best Performing Model",
                text: `${s.best_model} achieved an R² of ${s.best_r2} with MAE of ${s.best_mae}, accurately predicting ratings for IMDb Indian movies.`,
            },
            {
                icon: "🎬",
                bg: "rgba(59,130,246,0.1)",
                title: "Director Influence",
                text: "Director's historical average rating is the single most influential predictor, accounting for over 57% of the model's feature importance.",
            },
            {
                icon: "⭐",
                bg: "rgba(239,68,68,0.1)",
                title: "Actor Impact",
                text: "Lead actors collectively contribute ~30% of the prediction power. Casting well-regarded actors significantly correlates with higher ratings.",
            },
            {
                icon: "📊",
                bg: "rgba(16,185,129,0.1)",
                title: "Ensemble Advantage",
                text: "Tree-based models (Random Forest, Gradient Boosting) significantly outperform linear models, indicating non-linear relationships in the data.",
            },
            {
                icon: "🎭",
                bg: "rgba(139,92,246,0.1)",
                title: "Genre Patterns",
                text: `Documentary, Biography, and History genres score the highest average ratings, while Horror and Action tend to score lower on average.`,
            },
            {
                icon: "📈",
                bg: "rgba(6,182,212,0.1)",
                title: "Feature Engineering",
                text: "Target encoding (mean rating per director/actor) and log-transformed votes proved to be the most effective engineered features.",
            },
        ];

        const grid = document.getElementById("findings-grid");
        grid.innerHTML = "";
        findings.forEach((f) => {
            const card = document.createElement("div");
            card.className = "finding-card";
            card.innerHTML = `
                <div class="finding-icon" style="background:${f.bg}">${f.icon}</div>
                <h4>${f.title}</h4>
                <p>${f.text}</p>
            `;
            grid.appendChild(card);
        });
    }
})();
