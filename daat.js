class DaatLib {
    constructor(canvasId, startDate, endDate) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.padding = { top: 40, right: 60, bottom: 80, left: 60 };
        
        this.startDate = new Date(startDate);
        this.endDate = new Date(endDate);

        this.showGhostSpectrum = true; 
        this.init();
    }

    toggleGhostMode() {
        this.showGhostSpectrum = !this.showGhostSpectrum;
    }

    init() {
        const dpr = window.devicePixelRatio || 1;
        this.width = 800;
        this.height = 600;
        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;
        this.ctx.scale(dpr, dpr);
    }

    getX(deg) {
        const plotWidth = this.width - this.padding.left - this.padding.right;
        return this.padding.left + (deg / 360) * plotWidth;
    }

    getY(dateString) {
        const date = new Date(dateString);
        const plotHeight = this.height - this.padding.top - this.padding.bottom;
        const totalTime = this.endDate - this.startDate;
        const elapsed = date - this.startDate;
        const ratio = elapsed / totalTime;
        return (this.height - this.padding.bottom) - (ratio * plotHeight);
    }

    getColorByPeriod(tp) {
        if (tp >= 10.2) return "#FF4D4D"; 
        if (tp >= 7.75) return "#FFD700"; 
        if (tp >= 3.93) return "#00FF7F"; 
        return "#00E5FF";                
    }

    drawGrid() {
        const ctx = this.ctx;
        ctx.strokeStyle = "#444444"; 
        ctx.lineWidth = 1;

        for (let deg = 0; deg <= 360; deg += 45) {
            const x = this.getX(deg);
            ctx.beginPath();
            ctx.moveTo(x, this.padding.top);
            ctx.lineTo(x, this.height - this.padding.bottom);
            ctx.stroke();
            
            ctx.fillStyle = "#888888"; 
            ctx.textAlign = "center";
            ctx.font = "10px Arial";
            ctx.fillText(deg + "°", x, this.height - this.padding.bottom + 20);
        }

        const diffDays = Math.ceil(Math.abs(this.endDate - this.startDate) / (1000 * 60 * 60 * 24));
        ctx.textAlign = "right";
        for (let i = 0; i <= diffDays; i++) {
            let current = new Date(this.startDate);
            current.setDate(current.getDate() + i);
            const y = this.getY(current);
            ctx.beginPath();
            ctx.moveTo(this.padding.left, y);
            ctx.lineTo(this.width - this.padding.right, y);
            ctx.stroke();
            
            ctx.fillStyle = "#BBBBBB"; 
            ctx.font = "11px Arial";
            ctx.fillText(current.getDate(), this.padding.left - 10, y + 4);
        }
    }

    drawWave(y, direction, energy, color, opacity, windSpeed = 0) {
        const ctx = this.ctx;
        const spread = 35;
        const windH = windSpeed * 0.5; // Ajuste de sensibilidade da altura do retângulo
    
        ctx.save();
        
        ctx.beginPath();
        ctx.rect(this.padding.left, this.padding.top, 
                 this.width - this.padding.left - this.padding.right, 
                 this.height - this.padding.top - this.padding.bottom);
        ctx.clip();
    
        ctx.globalCompositeOperation = 'lighter';
    
        [-360, 0, 360].forEach(offset => {
            const pathBase = new Path2D();
            const pathWind = new Path2D();
    
            // --- CALCULO DA CURVA PRINCIPAL ---
            const points = [];
            for (let i = -spread; i <= spread; i++) {
                const x = this.getX(direction + i + offset);
                const norm = i / spread;
                const h = energy * Math.pow(Math.cos(norm * Math.PI / 2), 4);
                points.push({x, y: y - h, h});
            }
    
            // --- DESENHO DA GAUSIANA ---
            pathBase.moveTo(this.getX(direction - spread + offset), y);
            points.forEach(p => pathBase.lineTo(p.x, p.y));
            pathBase.lineTo(this.getX(direction + spread + offset), y);
            pathBase.closePath();
    
            ctx.globalAlpha = opacity;
            ctx.fillStyle = color;
            ctx.fill(pathBase);
    
            // --- DESENHO DA BORDA (VENTO) ---
            if (windSpeed > 0 && opacity > 0.5) { // Somente para ondas primárias
                pathWind.moveTo(points[0].x, points[0].y);
                
                // Borda superior 
                points.forEach(p => pathWind.lineTo(p.x, p.y - windH));
                
                // Borda inferior (seguindo o topo da onda) voltando
                for (let i = points.length - 1; i >= 0; i--) {
                    pathWind.lineTo(points[i].x, points[i].y);
                }
                pathWind.closePath();
    
                ctx.globalAlpha = 0.4;
                ctx.fillStyle = "#ffffff"; // Cor do preenchimento do vento
                ctx.fill(pathWind);
                
                ctx.globalAlpha = 0.8;
                ctx.strokeStyle = "#ffffff";
                ctx.lineWidth = 1;
                ctx.stroke(pathWind);
            }
        });
    
        ctx.restore();
    }

    plotWaveEvent(date, data, windSpeed = 0) {
        const partitions = Array.isArray(data) ? data : [data];
        
        partitions.forEach(p => {
            const y = this.getY(date);
            const color = this.getColorByPeriod(p.tp);
            
            let opacity = 0;
            if (p.primary) {
                opacity = 0.85;
            } else if (this.showGhostSpectrum) {
                opacity = 0.25; 
            }
            
            if (opacity > 0) {
                // O vento só deve ser aplicado à partição primária 
                // ou se o dado de vento estiver dentro da partição.
                const v = p.primary ? windSpeed : 0; 
                this.drawWave(y, p.dir, p.hs, color, opacity, v);
            }
        });
    }

    drawWind(date, direction, speed, style = 'pizza') {
        const ctx = this.ctx;
        const x = this.getX(direction);
        const y = this.getY(date);
        ctx.save();
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 1;
        
        if (style === 'pizza') {
            const radius = 15;
            const speedRatio = Math.min(speed / 40, 1); 
            const spreadRad = speedRatio * Math.PI;
            const centerAngle = (direction - 90) * (Math.PI / 180);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.arc(x, y, radius, centerAngle - spreadRad/2, centerAngle + spreadRad/2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }

    drawLegend() {
        const ctx = this.ctx;
        const startY = this.height - 35;
        const labels = [
            {t: ">10.2s", c: "#FF4D4D"}, {t: "7.7s", c: "#FFD700"}, 
            {t: "3.9s", c: "#00FF7F"}, {t: "<3.9s", c: "#00E5FF"}
        ];
        ctx.textAlign = "left";
        ctx.font = "11px Arial";
        labels.forEach((l, i) => {
            ctx.fillStyle = l.c;
            ctx.fillRect(20 + i*90, startY, 15, 15);
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 0.5;
            ctx.strokeRect(20 + i*90, startY, 15, 15);
            ctx.fillStyle = "#EEEEEE"; 
            ctx.fillText(l.t, 40 + i*90, startY + 12);
        });
    }

    drawWindLegend() {
        const ctx = this.ctx;
        const xBase = this.width - 220;
        const yBase = this.height - 30;
        ctx.fillStyle = "#AAAAAA";
        ctx.font = "10px Arial";
        ctx.textAlign = "right";
        ctx.fillText("Vento (vel):", xBase - 15, yBase + 5);

        [10, 25, 40].forEach((s, i) => {
            const x = xBase + (i * 60);
            const ratio = s / 40;
            const spread = ratio * Math.PI;
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.moveTo(x, yBase);
            ctx.arc(x, yBase, 12, -Math.PI/2 - spread/2, -Math.PI/2 + spread/2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#EEEEEE";
            ctx.textAlign = "center";
            ctx.fillText(s + "m/s", x, yBase + 25);
        });
    }

    addInteractivity(dataArray, renderFunc) {
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const mouseX = (e.clientX - rect.left) * (this.width / rect.width);
            const mouseY = (e.clientY - rect.top) * (this.height / rect.height);
            renderFunc();
            dataArray.forEach(item => {
                const pxX = this.getX(item.dir);
                const pxY = this.getY(item.data);
                const dist = Math.sqrt(Math.pow(mouseX - pxX, 2) + Math.pow(mouseY - pxY, 2));
                if (dist < 30) {
                    this.showTooltip(mouseX, mouseY, item);
                }
            });
        });
    }
    
showTooltip(x, y, info) {
    const ctx = this.ctx;
    const padding = 12;
    const lineHeight = 16;
    
    // 1. Preparar os textos que serão exibidos
    const dateObj = new Date(info.data);
    const lines = [
        { text: `Data: ${dateObj.getDate()}/${dateObj.getMonth()+1} ${dateObj.getHours()}:00`, bold: true, color: "#1a1a1a" },
        { text: `Direção: ${info.dir}°`, bold: false, color: "#444" },
        { text: `Altura (Hs): ${(info.hs/10).toFixed(1)}m`, bold: false, color: "#444" },
        { text: `Período (Tp): ${info.tp}s`, bold: false, color: "#444" },
        { text: `Vento: ${info.vento} m/s`, bold: true, color: "#D32F2F" }
    ];

    // 2. Calcular a largura dinâmica baseada na maior linha
    ctx.font = "bold 11px Arial"; 
    let maxTextWidth = 0;
    lines.forEach(line => {
        const width = ctx.measureText(line.text).width;
        if (width > maxTextWidth) maxTextWidth = width;
    });

    const boxW = maxTextWidth + (padding * 2);
    const boxH = (lines.length * lineHeight) + padding;

    // 3. Posicionamento inteligente 
    let drawX = x + 15;
    let drawY = y - boxH - 10;

    if (drawX + boxW > this.width) drawX = x - boxW - 15; 
    if (drawY < 0) drawY = y + 20; 

    ctx.save();
    
    // Sombra 
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;

    // Fundo do Balão
    ctx.fillStyle = "rgba(255, 255, 255, 0.98)";
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, boxW, boxH, 6);
    ctx.fill();
    
    // Reset da sombra 
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // 4. Renderização do Texto
    lines.forEach((line, index) => {
        ctx.fillStyle = line.color;
        ctx.font = `${line.bold ? 'bold' : ''} 11px Arial`;
        ctx.textAlign = "left";
        ctx.fillText(
            line.text, 
            drawX + padding, 
            drawY + padding + (index * lineHeight) + 4
        );
    });

    ctx.restore();
}
}