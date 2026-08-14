document.addEventListener("DOMContentLoaded", () => {
    
    // =========================================
    // 1. SPA Navigation Logic
    // =========================================
    const navLinks = document.querySelectorAll('.nav-link');
    const views = document.querySelectorAll('.view-section');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Remove active state from all tabs and views
            navLinks.forEach(l => l.classList.remove('active'));
            views.forEach(v => v.classList.remove('active'));
            
            // Activate target tab and view
            link.classList.add('active');
            const targetId = link.getAttribute('data-target');
            document.getElementById(targetId).classList.add('active');
        });
    });

    // =========================================
    // 2. Data Ingestion & File Handling
    // =========================================
    const fileInput = document.getElementById('csv-upload');
    const processBtn = document.getElementById('process-btn');
    const fileLabel = document.getElementById('file-label');
    let selectedFile = null;

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            selectedFile = e.target.files[0];
            fileLabel.innerText = `Selected: ${selectedFile.name}`;
            processBtn.disabled = false;
        }
    });

    processBtn.addEventListener('click', async () => {
        if (!selectedFile) return;

        processBtn.innerHTML = `<i class="ph ph-spinner spinner"></i> Running FinBERT Sentiment Model...`;
        processBtn.disabled = true;

        const formData = new FormData();
        formData.append("file", selectedFile);

        try {
            console.log("📡 Sending dataset to FastAPI backend...");
            
            const response = await fetch("http://127.0.0.1:8000/api/analyze_market_data", {
                method: "POST",
                body: formData
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.detail || "Failed to process dataset.");
            }

            const result = await response.json();
            console.log("✅ Analysis complete:", result);

            // Automatically redirect user back to main Terminal View
            navLinks[0].click();

            // Render interactive chart with details
            renderFinancialChart(result);

        } catch (error) {
            console.error("Analysis Error:", error);
            alert(`⚠️ Processing Error: ${error.message}`);
        } finally {
            processBtn.innerHTML = `<i class="ph ph-cpu"></i> Run FinBERT Analysis`;
            processBtn.disabled = false;
        }
    });

    // =========================================
    // 3. Interactive Chart Logic (ApexCharts)
    // =========================================
    let chartInstance = null;

    function renderFinancialChart(result) {
        const chartElement = document.getElementById('financial-chart');
        chartElement.innerHTML = ''; // Clear placeholder state

        // Update top signal recommendation box
        const recBox = document.getElementById('ai-recommendation');
        recBox.innerText = result.recommendation;
        recBox.className = ''; 

        if (result.recommendation === "STRONG BUY") recBox.classList.add('signal-buy');
        else if (result.recommendation === "STRONG SELL") recBox.classList.add('signal-sell');
        else recBox.classList.add('signal-neutral');

        // Extract coordinates
        const pricesData = result.data.map(item => ({ x: item.x, y: item.y }));

        // ApexCharts Configuration
        const options = {
            series: [{
                name: 'Stock Price',
                data: pricesData
            }],
            chart: {
                type: 'area',
                height: '100%',
                background: 'transparent',
                toolbar: { show: false },
                animations: {
                    enabled: true,
                    easing: 'easeinout',
                    speed: 800
                }
            },
            theme: { mode: 'dark' },
            colors: ['#3b82f6'],
            fill: {
                type: 'gradient',
                gradient: {
                    shadeIntensity: 1,
                    opacityFrom: 0.45,
                    opacityTo: 0.05,
                    stops: [0, 100]
                }
            },
            dataLabels: { enabled: false },
            stroke: {
                curve: 'smooth',
                width: 3
            },
            xaxis: {
                type: 'category',
                labels: { style: { colors: '#94a3b8' } }
            },
            yaxis: {
                labels: {
                    style: { colors: '#94a3b8' },
                    formatter: (value) => "$" + value.toFixed(2)
                }
            },
            grid: {
                borderColor: '#242f47',
                strokeDashArray: 4
            },
            
            // Custom Tooltip on Hover
            tooltip: {
                custom: function({ dataPointIndex }) {
                    const point = result.data[dataPointIndex];
                    const labelColor = point.sentiment_label === 'POSITIVE' ? '#10b981' : 
                                       point.sentiment_label === 'NEGATIVE' ? '#ef4444' : '#f59e0b';
                    
                    return `
                        <div class="apexcharts-tooltip-title">${point.x}</div>
                        <div style="font-size: 1.15rem; font-weight: 800; margin-bottom: 10px;">
                            Price: $${point.y.toFixed(2)}
                        </div>
                        <div style="font-size: 0.75rem; color: #94a3b8; margin-bottom: 2px; text-transform: uppercase; font-weight: 700;">
                            Associated Headline:
                        </div>
                        <div style="font-size: 0.85rem; line-height: 1.35; margin-bottom: 10px; color: #cbd5e1;">
                            "${point.headline}"
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #334155; padding-top: 8px;">
                            <span style="font-size: 0.78rem; color: #94a3b8;">NLP Sentiment:</span>
                            <strong style="color: ${labelColor}; font-size: 0.85rem;">${point.sentiment_label} (${point.sentiment_score}%)</strong>
                        </div>
                    `;
                }
            }
        };

        if (chartInstance) {
            chartInstance.destroy();
        }

        chartInstance = new ApexCharts(chartElement, options);
        chartInstance.render();
    }
});