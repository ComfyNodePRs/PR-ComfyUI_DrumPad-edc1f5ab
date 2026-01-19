/**
 * ComfyUI DrumPad
 * Layout: [PADS] [SEQUENCER] [CONTROLS]
 */

import { app } from "../../../scripts/app.js";
import { getAudioEngine } from "./DrumPadAudio.js";
import { PAD_LABELS, KITS, MODES, KEYS } from "./DrumPadConstants.js";

const PAD_COLORS = [
    "#ff3333", "#ff6633", "#ff9933", "#ffcc33",
    "#33ff33", "#33ff99", "#33ffcc", "#33ffff",
    "#3399ff", "#3366ff", "#6633ff", "#9933ff",
    "#ff33ff", "#ff3399", "#cc3366", "#993333"
];

const LAYOUT = {
    PANEL_WIDTH: 200,
    SEQ_WIDTH: 70,
    GAP_SMALL: 6,
    GAP_LARGE: 12,
    STEP_GAP: 3,
    PAD_START_X: 25,
    PAD_START_Y: 80,
    HEADER_HEIGHT: 45,
    KNOB_RADIUS: 24,
    KNOBS_Y: 150,
    FADER_Y: 240,
    FADER_TRACK_H: 90,
    FADER_TRACK_W: 6,
    FADER_CAP_W: 30,
    FADER_CAP_H: 48,
    BTN_WIDTH: 150,
    BTN_HEIGHT: 28,
    BTN_START_Y: 375
};


const INSTRUMENT_TYPES = {
    kick: "kick", bass: "kick", bd: "kick",
    snare: "snare", sn: "snare", sd: "snare", clap: "clap", cp: "clap", rim: "rim",
    hihat: "hihat", hh: "hihat", hat: "hihat", oh: "hihat", ch: "hihat",
    tom: "tom", perc: "perc", conga: "perc", bongo: "perc",
    cymbal: "cymbal", crash: "cymbal", ride: "cymbal",
    fx: "fx", noise: "fx", zap: "fx",
    synth: "synth", lead: "synth", pad: "synth", bassline: "synth",
    vocal: "vocal", vox: "vocal", chant: "vocal"
};

function detectInstrumentType(soundName) {
    if (!soundName) return "default";
    const lower = soundName.toLowerCase();
    for (const [key, type] of Object.entries(INSTRUMENT_TYPES)) {
        if (lower.includes(key)) return type;
    }
    return "default";
}


function drawInstrumentIcon(ctx, type, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (type) {
        case "kick":
            ctx.beginPath();
            ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
            ctx.fill();
            break;
        case "snare":
            ctx.beginPath();
            ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-size * 0.4, 0);
            ctx.lineTo(size * 0.4, 0);
            ctx.stroke();
            break;
        case "clap":
            ctx.beginPath();
            ctx.moveTo(-size * 0.4, 0);
            ctx.lineTo(-size * 0.2, -size * 0.3);
            ctx.lineTo(0, size * 0.3);
            ctx.lineTo(size * 0.2, -size * 0.3);
            ctx.lineTo(size * 0.4, 0);
            ctx.stroke();
            break;
        case "hihat":
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-size * 0.3, -size * 0.3);
            ctx.lineTo(size * 0.3, size * 0.3);
            ctx.moveTo(size * 0.3, -size * 0.3);
            ctx.lineTo(-size * 0.3, size * 0.3);
            ctx.stroke();
            break;
        case "rim":
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, size * 0.35, 0, Math.PI * 2);
            ctx.stroke();
            break;
        case "tom":
            ctx.fillStyle = color;
            const d = size * 0.2;
            ctx.beginPath();
            ctx.arc(-d, -d, 1.5, 0, Math.PI * 2);
            ctx.arc(d, -d, 1.5, 0, Math.PI * 2);
            ctx.arc(-d, d, 1.5, 0, Math.PI * 2);
            ctx.arc(d, d, 1.5, 0, Math.PI * 2);
            ctx.fill();
            break;
        case "cymbal":
            ctx.beginPath();
            ctx.moveTo(0, -size * 0.5); ctx.lineTo(0, size * 0.5);
            ctx.moveTo(-size * 0.5, 0); ctx.lineTo(size * 0.5, 0);
            ctx.moveTo(-size * 0.3, -size * 0.3); ctx.lineTo(size * 0.3, size * 0.3);
            ctx.moveTo(size * 0.3, -size * 0.3); ctx.lineTo(-size * 0.3, size * 0.3);
            ctx.stroke();
            break;
        case "fx":
            ctx.beginPath();
            for (let i = 0; i < 20; i++) {
                const angle = 0.5 * i;
                const r = 1 + i * (size * 0.02);
                ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
            }
            ctx.stroke();
            break;
        case "synth":
            ctx.beginPath();
            ctx.moveTo(-size * 0.4, 0);
            ctx.bezierCurveTo(-size * 0.2, -size * 0.5, size * 0.2, size * 0.5, size * 0.4, 0);
            ctx.stroke();
            break;
        case "vocal":
            ctx.beginPath();
            ctx.arc(0, -2, size * 0.2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-size * 0.1, size * 0.2);
            ctx.lineTo(size * 0.1, size * 0.2);
            ctx.stroke();
            break;
        default:
            ctx.beginPath();
            ctx.moveTo(-size * 0.3, 0);
            ctx.lineTo(-size * 0.1, -size * 0.3);
            ctx.lineTo(size * 0.1, size * 0.3);
            ctx.lineTo(size * 0.3, 0);
            ctx.stroke();
            break;
    }
    ctx.restore();
}


function getDesign(width, height, state) {
    const labels = PAD_LABELS[state.kit] || PAD_LABELS["90s MPC"];
    const gridSize = state.gridSize || 4;
    const totalPads = gridSize * gridSize;

    const gridW = state.gridTotalW;
    const seqX = state.seqX;
    const panelX = state.panelX;
    const padAreaW = state.padAreaW;
    const padY = state.padY || 80;

    return `
    <div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px; height:${height}px; background:#020202; overflow:hidden; display:flex; font-family:sans-serif;">
        <style>
            .container { display:flex; width:100%; height:100%; background:#050505; border:1px solid rgba(255,255,255,0.05); border-radius:4px; overflow:hidden; position:relative; }
            .chassis-main { 
                flex:1; 
                position:absolute; top:0; left:0; bottom:0; width:${panelX}px; 
                background: linear-gradient(135deg, #1c1c1c 0%, #111 100%);
                box-shadow:inset 0 0 80px rgba(0,0,0,0.8); 
            }
            .chassis-main::before {
                content: "";
                position: absolute; inset: 0; pointer-events: none; opacity: 0.08;
                background-image: repeating-linear-gradient(90deg, transparent 0, transparent 1px, #fff 1px, #fff 2px);
                background-size: 4px 100%;
                mix-blend-mode: overlay;
            }
            
            .screw { width:12px; height:12px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #555, #1a1a1a); position:absolute; box-shadow:0 1px 3px rgba(0,0,0,0.8); display:flex; align-items:center; justify-content:center; z-index:50;}
            .screw::after { content:''; width:8px; height:8px; background:url("data:image/svg+xml,%3Csvg viewBox='0 0 10 10' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M2,5 L8,5 M5,2 L5,8' stroke='%23111' stroke-width='1.5'/%3E%3C/svg%3E"); opacity:0.7; }
            
            .header { height:45px; display:flex; align-items:center; justify-content:space-between; padding:0 20px; background:rgba(0,0,0,0.4); border-bottom:1px solid rgba(0,0,0,0.9); width:${panelX - 20}px;}
            .title { font-size:10px; color:#555; letter-spacing:3px; font-weight:bold; text-transform:uppercase; text-shadow:0 1px 1px black; }
            
            .pad-grid { 
                position:absolute; top:${padY}px; left:25px; 
                width:${gridW}px; height:auto;
                display:grid; grid-template-columns:repeat(${gridSize},1fr); gap:${gridSize === 8 ? 6 : 12}px; 
                z-index:10; 
            }
            .pad-socket { 
                background: transparent; 
                padding:${gridSize === 8 ? 2 : 4}px; 
                aspect-ratio: 1 / 1; 
                position: relative;
                pointer-events: none;
            }
            
            .silicone-pad { 
                width:100%; height:100%; 
                background: transparent; 
                display:flex; flex-direction:column; justify-content:flex-end; padding:${gridSize === 8 ? 2 : 8}px; box-sizing:border-box;
            }
            
            .pad-label, .pad-sound { display:none !important; }

            
            .seq-container {
                position:absolute; top:${padY}px; left:${seqX}px; width:70px; height:${state.gridTotalH}px;
                background:#080808; border-radius:4px; border:1px solid #222;
                box-shadow:inset 0 0 20px black;
                display:flex; flex-direction:column; align-items:center;
                padding-top:10px;
            }
            .seq-label { font-size:9px; color:#444; transform:rotate(-90deg) translateX(-50%); white-space:nowrap; margin-bottom:10px; letter-spacing:2px; font-weight:bold; }

            .boutique-strip { 
                position:absolute; top:0; right:0; bottom:0; width:200px; 
                background:linear-gradient(180deg, #181818 0%, #111 100%); 
                box-shadow:-5px 0 20px rgba(0,0,0,0.8); z-index:20; 
                border-left:1px solid #333;
            }
            
            .ctrl-label { position:absolute; font-size:9px; color:#666; font-weight:bold; letter-spacing:1px; text-transform:uppercase; text-align:center; width:100%; }
            .nixie-case { position:absolute; top:30px; left:20px; width:160px; height:60px; background:#080200; border:1px solid #331; box-shadow:inset 0 5px 15px black; border-radius:4px; }
        </style>
        
        <div class="container">
            <div class="chassis-main">
                <div class="header">
                </div>
                
                <div class="pad-grid">
                    ${[...Array(totalPads)].map((_, i) => {
        let lbl = "";
        if (gridSize === 4) {
            lbl = ["A", "B", "C", "D"][Math.floor(i / 4)] + "-" + (i % 4 + 1);
        } else {
            lbl = (i + 1).toString();
        }
        return `<div class="pad-socket"><div class="silicone-pad"><span class="pad-label">${lbl}</span><span class="pad-sound">${labels[i] || ""}</span></div></div>`;
    }).join('')}
                </div>

                <div class="seq-container">
                </div>
            </div>
            
            <div class="boutique-strip">
                <div class="screw" style="top:10px; left:10px;"></div><div class="screw" style="top:10px; right:10px;"></div>
            </div>
        </div>
    </div>`;
}


app.registerExtension({
    name: "ComfyUI.DrumPad",

    async beforeRegisterNodeDef(nodeType, nodeData, app) {
        if (nodeData.name !== "DrumPad") return;

        const orig = nodeType.prototype.onNodeCreated;

        nodeType.prototype.onNodeCreated = function () {
            orig?.apply(this, arguments);

            this.kit = "90s MPC";
            this.playbackMode = MODES.SINGLE;
            this.selectedPads = new Set();
            this.sequence = [];
            this.masterVol = 0.8;
            this.pitch = 1.0;
            this.swing = 0.5;
            this.isPlay = false;
            this.isRec = false;
            this.bpm = 120;
            this.pressedPad = -1;
            this.currentStep = 0;
            this.lastStepTime = 0;
            this.timerID = null;
            this.isLoading = false;
            this.loadedKitData = {};
            this.playbackPads = new Set();
            this.padVolumes = new Array(64).fill(0.8);

            this.stepCount = 16;
            this.gridSize = 4;
            this.seqPage = 0;
            this.showIcons = true;
            this.editStep = 0;

            this.filename = "my_beat.mp3";
            this.isEditingFilename = false;
            this.filenameCursor = 0;

            this.showSoundPicker = false;
            this.soundLibrary = null;
            this.pickerCategory = null;
            this.pickerScroll = 0;
            this.pickerHover = null;
            this.pickerSelectedSound = null;

            this.size = [880, 640];
            this.minWidth = 600;
            this.minHeight = 450;
            if (this.size[0] < this.minWidth) this.size[0] = this.minWidth;
            if (this.size[1] < this.minHeight) this.size[1] = this.minHeight;

            this.audio = getAudioEngine();

            this.img = new Image();
            this.lastUrl = "";
            this.img.onload = () => { this.setDirtyCanvas(true); };

            this.hoverHit = null;
            this.draggingKnob = null;
            this.lastMouseY = 0;
            this.lastHitString = "";

            if (this.widgets) {
                this.widgets.forEach(w => {
                    w.computeSize = () => [0, -4];
                    if (w.name === "pad_state") {
                        w.hidden = true;
                        w.value = "{}";
                    }
                });
            }

            this.onKey = this.handleKey.bind(this);
            document.addEventListener('keydown', this.onKey);
            this.onKeyUp = this.handleKeyUp.bind(this);
            document.addEventListener('keyup', this.onKeyUp);

            this.loadKit("90s MPC");
            setTimeout(() => this.updateOutput(), 100);
        };

        nodeType.prototype.onRemoved = function () {
            document.removeEventListener('keydown', this.onKey);
            document.removeEventListener('keyup', this.onKeyUp);
        };

        nodeType.prototype.onMouseDown = function (e, pos) {
            if (this.showSoundPicker) {
                const pickerHit = this.getPickerHit(pos[0], pos[1]);
                if (this.handlePickerClick(pickerHit)) {
                    return true;
                }
            }

            const hit = this.getHit({ x: pos[0], y: pos[1] });

            if (this.audio && this.audio.audioContext && this.audio.audioContext.state === 'suspended') {
                this.audio.audioContext.resume();
            }

            if (hit && hit.id === 'filename_edit') {
                this.isEditingFilename = true;
                this.filenameCursor = this.filename.length;
                this.setDirtyCanvas(true);
            } else {
                if (this.isEditingFilename) {
                    this.isEditingFilename = false;
                    this.setDirtyCanvas(true);
                }
            }

            if (hit) {

                if (hit.type === 'knob') this.draggingKnob = hit.id;
                else this.draggingKnob = null;
                this.lastMouseY = e.canvasY;

                if (hit.type === 'pad') {
                    if (!this.isPlay) {
                        this.selectedPads.clear();
                        this.selectedPads.add(hit.index);
                    }
                    this.pressedPad = hit.index;
                    this.handlePad(hit.index);
                    this.setDirtyCanvas(true);
                } else if (hit.type === 'act') {
                    this.handleButton(hit.id);
                } else if (hit.type === 'step') {
                    this.toggleStep(hit.index + (this.seqPage * 16));
                } else if (hit.type === 'page') {
                    const totalPages = Math.ceil(this.stepCount / 16);
                    this.seqPage = (this.seqPage + 1) % totalPages;
                    this.setDirtyCanvas(true);
                }
                return true;
            }

            if (!hit) {
                const layout = this._getLayout();
                if (layout) {
                    const { padX, padY, gridTotalW, gridTotalH } = layout;
                    const x = pos[0];
                    const y = pos[1];

                    if (x >= padX - 12 && x <= padX + gridTotalW + 12 && y >= padY - 12 && y <= padY + gridTotalH + 12) {
                        this.selectedPads.clear();
                        this.setDirtyCanvas(true);
                    }
                }
            }
            return false;
        };

        nodeType.prototype.onMouseUp = function (e, pos) {
            this.draggingKnob = null;
            if (this.pressedPad !== -1) {
                this.pressedPad = -1;
                this.setDirtyCanvas(true);
            }
        };

        nodeType.prototype.onMouseMove = function (e, pos) {
            if (this.showSoundPicker) {
                const pickerHit = this.getPickerHit(pos[0], pos[1]);
                if (pickerHit !== this.pickerHover) {
                    this.pickerHover = pickerHit;
                    this.setDirtyCanvas(true);
                }
                return;
            }

            const hit = this.getHit({ x: pos[0], y: pos[1] });
            const currentHitString = hit ? JSON.stringify(hit) : "";

            if (currentHitString !== this.lastHitString) {
                this.hoverHit = hit;
                this.lastHitString = currentHitString;
                this.setDirtyCanvas(true);
            }

            if (this.draggingKnob && e.buttons === 1) {
                const delta = (this.lastMouseY - e.canvasY) * 0.01;
                if (Math.abs(delta) > 0.001) {
                    this.lastMouseY = e.canvasY;
                    if (this.draggingKnob === 'vol') {
                        this.masterVol = Math.max(0, Math.min(1, this.masterVol + delta));
                    } else if (this.draggingKnob === 'pad_vol') {
                        if (this.selectedPads.size > 0) {
                            const padIdx = [...this.selectedPads][0];
                            let newVol = Math.max(0, Math.min(1, this.padVolumes[padIdx] + delta));
                            this.padVolumes[padIdx] = newVol;
                        }
                    } else if (this.draggingKnob === 'pitch') {
                        this.pitch = Math.max(0.1, Math.min(2.0, this.pitch + (delta * 2)));
                    } else if (this.draggingKnob === 'swing') {
                        this.swing = Math.max(0, Math.min(1, this.swing + delta));
                    } else if (this.draggingKnob === 'bpm') {
                        this.bpm = Math.max(40, Math.min(300, Math.round(this.bpm + (delta * 100))));
                    }
                    this.setDirtyCanvas(true);
                }
            }
        };

        nodeType.prototype.onMouseEnter = function (event) {
            this.isMouseOver = true;
        };

        nodeType.prototype.onMouseLeave = function (event) {
            this.isMouseOver = false;
        };

        nodeType.prototype.onResize = function (size) {
            const MIN_W = 620;
            const MIN_H = 520;

            let changed = false;

            if (size[0] < MIN_W) {
                size[0] = MIN_W;
                changed = true;
            }
            if (size[1] < MIN_H) {
                size[1] = MIN_H;
                changed = true;
            }

            if (changed) {
                this.setDirtyCanvas(true);
            }
        };

        nodeType.prototype.onMouseWheel = function (e) {
            if (this.showSoundPicker && this.pickerCategory) {
                const delta = e.deltaY > 0 ? 1 : -1;
                this.handlePickerScroll(delta);
                return true; // Consume event
            }
            return false;
        };

        nodeType.prototype._getLayout = function () {
            if (!this.size) return null;

            const panelW = LAYOUT.PANEL_WIDTH;
            const seqW = LAYOUT.SEQ_WIDTH;

            const leftMargin = 25;
            const midGap = 10;
            const rightMargin = 10;
            const topMargin = LAYOUT.PAD_START_Y;
            const bottomMargin = 40;

            const panelX = this.size[0] - panelW - rightMargin;
            const seqX = panelX - seqW - midGap;
            const padAreaW = seqX - leftMargin - midGap;
            const padAreaH = this.size[1] - topMargin - bottomMargin;

            const gap = (this.gridSize === 8) ? LAYOUT.GAP_SMALL : LAYOUT.GAP_LARGE;

            const maxPadW = (padAreaW - ((this.gridSize - 1) * gap)) / this.gridSize;
            const maxPadH = (padAreaH - ((this.gridSize - 1) * gap)) / this.gridSize;
            const padSize = Math.max(20, Math.min(maxPadW, maxPadH));

            const gridTotalW = (padSize * this.gridSize) + (gap * (this.gridSize - 1));
            const gridTotalH = (padSize * this.gridSize) + (gap * (this.gridSize - 1));

            const padX = leftMargin + (padAreaW - gridTotalW) / 2;
            const padY = topMargin + (padAreaH - gridTotalH) / 2;

            const btnW = LAYOUT.BTN_WIDTH;
            const btnH = LAYOUT.BTN_HEIGHT;
            const btnX = panelX + (panelW - btnW) / 2;
            const h = this.size[1];

            let knobsY = h * 0.25;
            if (knobsY < 150) knobsY = 150;

            const knobR = LAYOUT.KNOB_RADIUS;
            const pitchX = panelX + (panelW * 0.25);
            const swingX = panelX + (panelW * 0.75);

            let faderY = h * 0.38;
            if (faderY < knobsY + 65) faderY = knobsY + 65;

            const trackH = LAYOUT.FADER_TRACK_H;
            const trackW = LAYOUT.FADER_TRACK_W;
            const capW = LAYOUT.FADER_CAP_W;
            const capH = LAYOUT.FADER_CAP_H;

            let btnStartY = faderY + trackH + 25;

            if (h > 600) {
                btnStartY = h * 0.60;
                if (btnStartY < faderY + trackH + 30) btnStartY = faderY + trackH + 30;
            }

            return {
                panelW, seqW, gap, padAreaW, padAreaH,
                maxPadW, maxPadH, padSize, gridTotalW, gridTotalH,
                padX, padY, seqX, panelX,
                btnW, btnH, btnX,
                knobR, knobsY, pitchX, swingX,
                faderY, trackH, trackW, capW, capH,
                btnStartY
            };
        };

        nodeType.prototype._drawNoise = function (ctx, x, y, w, h) {
            ctx.save();
            ctx.fillStyle = "rgba(255,255,255,0.03)";
            for (let i = 0; i < w; i += 2) {
                if (Math.random() > 0.5) ctx.fillRect(x + i, y + Math.random() * h, 1, 1);
            }
            ctx.restore();
        };

        nodeType.prototype._drawScrew = function (ctx, x, y) {
            ctx.save();
            ctx.translate(x, y);
            ctx.beginPath();
            ctx.arc(0, 0, 5, 0, Math.PI * 2);
            const headGrad = ctx.createRadialGradient(-2, -2, 0, 0, 0, 5);
            headGrad.addColorStop(0, "#555");
            headGrad.addColorStop(1, "#111");
            ctx.fillStyle = headGrad;
            ctx.fill();
            ctx.fillStyle = "#000";
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const ang = (i * 60) * Math.PI / 180;
                const r = 2.5;
                ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
            }
            ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.2)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(0, 0, 5, Math.PI, Math.PI * 1.5);
            ctx.stroke();
            ctx.restore();
        };


        nodeType.prototype.drawRect = function (ctx, x, y, w, h, r) {
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, r);
        };

        nodeType.prototype.drawPadOverlay = function (ctx, i, type, layout) {
            const { padX, padY, padSize, gap } = layout;
            const c = i % this.gridSize;
            const r = Math.floor(i / this.gridSize);
            const cellX = padX + c * (padSize + gap);
            const cellY = padY + r * (padSize + gap);

            const socketPad = (this.gridSize === 8) ? 2 : 4;
            const x = cellX + socketPad;
            const y = cellY + socketPad;
            const w = padSize - (socketPad * 2);
            const h = padSize - (socketPad * 2);

            const color = PAD_COLORS[i % 16] || "#ffffff";
            const isActive = (type === 'pressed');
            const isHover = (type === 'hover');
            const isSelected = (type === 'selected');
            const radius = 4;

            ctx.save();
            ctx.translate(x, y);

            ctx.fillStyle = "#0a0a0a";
            this.drawRect(ctx, -2, -2, w + 4, h + 4, radius + 2);
            ctx.fill();

            const socketShadow = ctx.createLinearGradient(-2, -2, w + 2, h + 2);
            socketShadow.addColorStop(0, "rgba(0,0,0,0.8)");
            socketShadow.addColorStop(1, "rgba(255,255,255,0.02)");
            ctx.fillStyle = socketShadow;
            this.drawRect(ctx, -2, -2, w + 4, h + 4, radius + 2);
            ctx.fill();

            let baseGrad;
            if (isActive) {
                baseGrad = ctx.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w * 0.9);
                baseGrad.addColorStop(0, "#ffffff");
                baseGrad.addColorStop(0.1, color);
                baseGrad.addColorStop(0.6, color);
                baseGrad.addColorStop(1, "#222");
            } else {
                baseGrad = ctx.createLinearGradient(0, 0, 0, h);
                baseGrad.addColorStop(0, "#333");
                baseGrad.addColorStop(1, "#1a1a1a");
            }

            ctx.fillStyle = baseGrad;
            this.drawRect(ctx, 0, 0, w, h, radius);
            ctx.fill();

            if (!isActive) {
                ctx.save();
                ctx.fillStyle = "rgba(0,0,0,0.15)";
                for (let n = 0; n < w; n += 2) {
                    if (Math.random() > 0.5) ctx.fillRect(n, Math.random() * h, 1, 1);
                }
                ctx.restore();
            }

            ctx.save();
            ctx.clip();
            const innerShadow = ctx.createLinearGradient(0, 0, w * 0.5, h * 0.5);
            innerShadow.addColorStop(0, "rgba(0,0,0,0.25)");
            innerShadow.addColorStop(1, "transparent");
            ctx.fillStyle = innerShadow;
            ctx.fillRect(0, 0, w, h);

            const innerHighlight = ctx.createLinearGradient(w * 0.5, h * 0.5, w, h);
            innerHighlight.addColorStop(0, "transparent");
            innerHighlight.addColorStop(1, "rgba(255,255,255,0.04)");
            ctx.fillStyle = innerHighlight;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();

            if (!isActive) {
                const specular = ctx.createLinearGradient(0, 0, 0, h * 0.4);
                specular.addColorStop(0, "rgba(255,255,255,0.08)");
                specular.addColorStop(1, "transparent");
                ctx.fillStyle = specular;
                this.drawRect(ctx, 2, 2, w - 4, h * 0.4, radius - 1);
                ctx.fill();
            }

            ctx.strokeStyle = isActive ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.06)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(radius, 0.5);
            ctx.lineTo(w - radius, 0.5);
            ctx.stroke();

            ctx.strokeStyle = "rgba(0,0,0,0.3)";
            ctx.beginPath();
            ctx.moveTo(radius, h - 0.5);
            ctx.lineTo(w - radius, h - 0.5);
            ctx.stroke();

            ctx.strokeStyle = isActive ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.4)";
            ctx.lineWidth = 0.5;
            this.drawRect(ctx, 0, 0, w, h, radius);
            ctx.stroke();

            if (isActive) {
                ctx.save();
                ctx.shadowColor = color;
                ctx.shadowBlur = 30;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
                ctx.fillStyle = "rgba(0,0,0,0)";
                this.drawRect(ctx, 0, 0, w, h, radius);
                ctx.fill();
                ctx.restore();

                const hotspot = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6);
                hotspot.addColorStop(0, "rgba(255,255,255,0.7)");
                hotspot.addColorStop(0.3, color);
                hotspot.addColorStop(1, "transparent");

                ctx.globalCompositeOperation = "screen";
                ctx.fillStyle = hotspot;
                this.drawRect(ctx, 0, 0, w, h, radius);
                ctx.fill();
                ctx.globalCompositeOperation = "source-over";
            }

            let label = "";
            if (this.gridSize === 4) {
                label = ["A", "B", "C", "D"][Math.floor(i / 4)] + "-" + (i % 4 + 1);
            } else {
                label = (i + 1).toString();
            }

            ctx.font = `bold ${this.gridSize === 8 ? 8 : 11}px sans-serif`;
            ctx.textAlign = "left";
            ctx.textBaseline = "bottom";

            if (isActive) {
                ctx.fillStyle = "rgba(0,0,0,0.5)";
            } else {
                ctx.fillStyle = "rgba(255,255,255,0.35)";
                ctx.shadowColor = "rgba(0,0,0,0.8)";
                ctx.shadowBlur = 1;
                ctx.shadowOffsetY = 1;
            }
            if (!this.showIcons)
                ctx.fillText(label, 6, h - 5);
            else if (this.gridSize !== 8) // Show label on large pads even with icons
                ctx.fillText(label, 6, h - 5);

            ctx.shadowColor = "transparent";

            if (this.showIcons && this.loadedKitData && (this.loadedKitData[i] || this.loadedKitData[String(i)])) {
                const soundData = this.loadedKitData[i] || this.loadedKitData[String(i)];
                const soundName = soundData.name || "";
                const itype = detectInstrumentType(soundName);
                const iconX = w / 2;
                const iconY = h / 2 - 2;
                const iconSize = this.gridSize === 8 ? 8 : 14;

                let iconColor = isActive ? "rgba(0,0,0,0.6)" : "rgba(255,255,255,0.4)";
                if (!isActive) {
                    ctx.shadowColor = "rgba(0,0,0,0.5)";
                    ctx.shadowBlur = 2;
                    ctx.shadowOffsetY = 1;
                }
                drawInstrumentIcon(ctx, itype, iconX, iconY, iconSize, iconColor);
                ctx.shadowBlur = 0;
            }

            if (isHover && !isActive && type !== 'selected') {
                ctx.fillStyle = "rgba(255,255,255,0.06)";
                this.drawRect(ctx, 0, 0, w, h, radius);
                ctx.fill();
                ctx.strokeStyle = "rgba(255,255,255,0.15)";
                ctx.lineWidth = 1;
                ctx.stroke();
            }

            if (type === 'selected') {
                ctx.strokeStyle = color;
                ctx.lineWidth = 2;
                ctx.shadowColor = color;
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.roundRect(0, 0, w, h, radius);
                ctx.stroke();
                ctx.shadowBlur = 0;
            }

            if (type === 'base') {
                const hasNote = this.sequence.some(n => n.pad === i);
                if (hasNote) {
                    ctx.fillStyle = "#080808";
                    ctx.beginPath();
                    ctx.arc(w - 8, 8, 3, 0, Math.PI * 2);
                    ctx.fill();

                    const ledGrad = ctx.createRadialGradient(w - 8, 8, 0, w - 8, 8, 2.5);
                    ledGrad.addColorStop(0, "#ffffff");
                    ledGrad.addColorStop(0.3, color);
                    ledGrad.addColorStop(1, color);

                    ctx.fillStyle = ledGrad;
                    ctx.shadowColor = color;
                    ctx.shadowBlur = 6;
                    ctx.beginPath();
                    ctx.arc(w - 8, 8, 2, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.shadowBlur = 0;
                }
            }

            ctx.restore();
        };

        nodeType.prototype.drawStepBtn = function (ctx, index, absStep, isActive, isPlayhead, isHover, baseColor, dotColors, layout) {
            const { padY, seqX, gridTotalH } = layout;
            const seqH = gridTotalH;
            const stepGap = 3;
            const stepH = (seqH - (15 * stepGap)) / 16;
            const totalStepsHeight = (stepH * 16) + (stepGap * 15);
            const seqWReal = 50;
            const btnStartX = seqX + 10;
            const btnStartY = padY + (seqH - totalStepsHeight) / 2 + 8;

            const sx = btnStartX;
            const sy = btnStartY + index * (stepH + stepGap);
            const sw = seqWReal;
            const sh = stepH;
            const r = 2;

            ctx.save();
            ctx.fillStyle = "#030303";
            this.drawRect(ctx, sx, sy, sw, sh, r + 1);
            ctx.fill();

            const bodyX = sx + 1;
            const bodyY = sy + 1;
            const bodyW = sw - 2;
            const bodyH = sh - 2;

            let bgFill;
            const activeColor = baseColor || "#ff9900";

            if (isActive) {
                const lit = ctx.createLinearGradient(bodyX, bodyY, bodyX, bodyY + bodyH);
                lit.addColorStop(0, activeColor);
                lit.addColorStop(1, activeColor);
                bgFill = lit;
                ctx.shadowColor = activeColor;
                ctx.shadowBlur = 10;
            } else {
                const topCol = isHover ? "#444" : "#333";
                const botCol = isHover ? "#2a2a2a" : "#1a1a1a";
                const matte = ctx.createLinearGradient(bodyX, bodyY, bodyX, bodyY + bodyH);
                matte.addColorStop(0, topCol);
                matte.addColorStop(1, botCol);
                bgFill = matte;
                if (isHover) {
                    ctx.shadowColor = "rgba(255,255,255,0.1)";
                    ctx.shadowBlur = 4;
                } else {
                    ctx.shadowColor = "rgba(0,0,0,0.5)";
                    ctx.shadowBlur = 2;
                    ctx.shadowOffsetY = 1;
                }
            }

            ctx.fillStyle = bgFill;
            this.drawRect(ctx, bodyX, bodyY, bodyW, bodyH, r);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;

            if (isActive) {
                ctx.fillStyle = "rgba(255,255,255,0.3)";
                ctx.globalCompositeOperation = "screen";
                ctx.fillRect(bodyX, bodyY, bodyW, bodyH * 0.4);
                ctx.globalCompositeOperation = "source-over";
            } else {
                ctx.strokeStyle = "rgba(255,255,255,0.1)";
                ctx.lineWidth = 0.5;
                ctx.strokeRect(bodyX, bodyY, bodyW, bodyH);
            }

            // STEP NUMBER
            ctx.font = "9px sans-serif";
            ctx.textAlign = "right";
            ctx.textBaseline = "middle";
            ctx.fillStyle = isActive ? "rgba(0,0,0,0.7)" : "#555";
            ctx.fillText((absStep + 1).toString().padStart(2, '0'), bodyX + bodyW - 4, bodyY + bodyH / 2 + 1);

            // EDIT CURSOR
            if (this.isRec && !this.isPlay && this.editStep === absStep) {
                ctx.strokeStyle = "#00aaff";
                ctx.lineWidth = 1;
                ctx.strokeRect(bodyX - 1, bodyY - 1, bodyW + 2, bodyH + 2);
            }

            // PLAYHEAD
            if (isPlayhead) {
                ctx.fillStyle = "#fff";
                ctx.shadowColor = "#fff";
                ctx.shadowBlur = 5;
                ctx.beginPath();
                ctx.roundRect(bodyX + 2, bodyY + 2, 2, bodyH - 4, 1);
                ctx.fill();
                ctx.shadowBlur = 0;
            }

            if (isActive) {
                ctx.save();
                ctx.shadowColor = activeColor;
                ctx.shadowBlur = 4;
                ctx.fillStyle = "#fff";
                ctx.beginPath();
                ctx.arc(bodyX + 6 + (isPlayhead ? 3 : 0), bodyY + 6, 1.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            // DOTS
            if (dotColors && dotColors.length > 0 && !isActive) {
                const dotSize = 3;
                const dotGap = 2;
                const maxDots = 6;
                let dotX = bodyX + 6;
                dotColors.slice(0, maxDots).forEach(c => {
                    ctx.fillStyle = c;
                    ctx.beginPath();
                    ctx.arc(dotX, bodyY + bodyH / 2, dotSize / 2, 0, Math.PI * 2);
                    ctx.fill();
                    dotX += dotSize + dotGap;
                });
            }
            ctx.restore();
        };

        nodeType.prototype.drawKnob = function (ctx, x, y, val) {
            ctx.save();
            ctx.translate(x, y);
            const r = 24;

            // Base
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = "#000"; ctx.fill();

            // Shadow
            ctx.save();
            ctx.shadowColor = "rgba(0,0,0,0.8)";
            ctx.shadowBlur = 15;
            ctx.shadowOffsetY = 8;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = "#000"; ctx.fill();
            ctx.restore();

            // Side
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
            const sideGrad = ctx.createLinearGradient(-r, -r, r, r);
            sideGrad.addColorStop(0, "#444");
            sideGrad.addColorStop(0.5, "#222");
            sideGrad.addColorStop(1, "#050505");
            ctx.fillStyle = sideGrad; ctx.fill();

            // Knurling
            ctx.strokeStyle = "rgba(0,0,0,0.6)";
            ctx.lineWidth = 1.5;
            for (let i = 0; i < 40; i++) {
                ctx.save();
                ctx.rotate((i * 9) * Math.PI / 180);
                ctx.beginPath(); ctx.moveTo(r - 3, 0); ctx.lineTo(r, 0); ctx.stroke();
                ctx.strokeStyle = "rgba(255,255,255,0.05)";
                ctx.lineWidth = 0.5;
                ctx.beginPath(); ctx.moveTo(r - 3, -0.5); ctx.lineTo(r, -0.5); ctx.stroke();
                ctx.restore();
            }

            // Face
            const faceR = 19;
            ctx.beginPath(); ctx.arc(0, 0, faceR, 0, Math.PI * 2);
            const faceGrad = ctx.createRadialGradient(0, -8, 0, 0, 0, faceR);
            faceGrad.addColorStop(0, "#666");
            faceGrad.addColorStop(0.3, "#333");
            faceGrad.addColorStop(1, "#111");
            ctx.fillStyle = faceGrad; ctx.fill();

            ctx.strokeStyle = "rgba(255,255,255,0.03)";
            ctx.lineWidth = 0.5;
            for (let j = 2; j < faceR; j += 2) {
                ctx.beginPath(); ctx.arc(0, 0, j, 0, Math.PI * 2); ctx.stroke();
            }

            ctx.strokeStyle = "rgba(255,255,255,0.15)";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(0, 0, faceR, 0, Math.PI * 2); ctx.stroke();

            const angle = ((val * 270) - 135) * (Math.PI / 180);
            ctx.rotate(angle);
            ctx.fillStyle = "#000";
            ctx.beginPath(); ctx.roundRect(-2, -faceR + 2, 4, 8, 1); ctx.fill();

            ctx.shadowColor = "#ffaa00";
            ctx.shadowBlur = 8;
            ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
            ctx.fillStyle = "#ffcc00";
            ctx.beginPath(); ctx.roundRect(-1, -faceR + 3, 2, 6, 1); ctx.fill();

            ctx.restore();
        };

        nodeType.prototype.drawBtn = function (ctx, y, text, active, color, layout, overrides = {}) {
            const { panelX } = layout;

            const btnX = overrides.x !== undefined ? overrides.x : (panelX + 25);
            const btnW = overrides.w !== undefined ? overrides.w : 150;
            const btnH = overrides.h !== undefined ? overrides.h : 34;

            ctx.save();
            ctx.fillStyle = "#020202";
            this.drawRect(ctx, btnX, y, btnW, btnH, 6);
            ctx.fill();

            const socketShadow = ctx.createLinearGradient(btnX, y, btnX, y + 12);
            socketShadow.addColorStop(0, "rgba(0,0,0,0.9)");
            socketShadow.addColorStop(1, "transparent");
            ctx.fillStyle = socketShadow;
            ctx.fill();

            const offset = active ? 2 : 0;
            const bodyX = btnX + 2;
            const bodyY = y + 2 + offset;
            const bodyW = btnW - 4;
            const bodyH = btnH - 4;
            const r = 4;

            if (!active) {
                ctx.shadowColor = "rgba(0,0,0,0.6)";
                ctx.shadowBlur = 6;
                ctx.shadowOffsetY = 3;
            }

            let bgStyle;
            if (active) {
                const lit = ctx.createLinearGradient(bodyX, bodyY, bodyX, bodyY + bodyH);
                lit.addColorStop(0, color);
                lit.addColorStop(1, "#ffeedd");
                bgStyle = lit;
                ctx.shadowColor = color;
                ctx.shadowBlur = 20;
            } else {
                const matte = ctx.createLinearGradient(bodyX, bodyY, bodyX, bodyY + bodyH);
                matte.addColorStop(0, "#383838");
                matte.addColorStop(1, "#222");
                bgStyle = matte;
            }
            ctx.fillStyle = bgStyle;
            this.drawRect(ctx, bodyX, bodyY, bodyW, bodyH, r);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;

            if (active) {
                const spot = ctx.createRadialGradient(bodyX + bodyW / 2, bodyY + bodyH / 2, 0, bodyX + bodyW / 2, bodyY + bodyH / 2, bodyW * 0.8);
                spot.addColorStop(0, "rgba(255,255,255,0.4)");
                spot.addColorStop(1, "transparent");
                ctx.globalCompositeOperation = "screen";
                ctx.fillStyle = spot;
                this.drawRect(ctx, bodyX, bodyY, bodyW, bodyH, r);
                ctx.fill();
                ctx.globalCompositeOperation = "source-over";
                ctx.strokeStyle = "rgba(255,255,255,0.6)";
                ctx.lineWidth = 1;
                ctx.stroke();
            } else {
                const sheen = ctx.createLinearGradient(bodyX, bodyY, bodyX, bodyY + bodyH / 3);
                sheen.addColorStop(0, "rgba(255,255,255,0.08)");
                sheen.addColorStop(1, "transparent");
                ctx.fillStyle = sheen;
                this.drawRect(ctx, bodyX, bodyY, bodyW, bodyH, r);
                ctx.fill();
                ctx.strokeStyle = "rgba(0,0,0,0.5)";
                ctx.lineWidth = 1;
                ctx.stroke();
            }

            // TEXT
            ctx.font = "bold 11px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const txtX = bodyX + bodyW / 2;
            const txtY = bodyY + bodyH / 2;
            if (active) {
                ctx.fillStyle = "rgba(0,0,0,0.85)";
                ctx.fillText(text, txtX, txtY);
            } else {
                ctx.fillStyle = "#aaa";
                ctx.shadowColor = "rgba(0,0,0,0.8)";
                ctx.shadowOffsetY = 1;
                ctx.shadowBlur = 0;
                ctx.fillText(text, txtX, txtY);
                ctx.shadowColor = "transparent";
            }
            ctx.restore();
        };

        nodeType.prototype.drawFader = function (ctx, cx, val, label, active, layout) {
            const { faderY, trackH, trackW, capW, capH } = layout;
            const cy = faderY;

            ctx.save();
            ctx.textAlign = "right";
            ctx.font = "600 7px 'Inter', sans-serif";

            const dbPoints = [
                { v: 1.0, lbl: "+6" },
                { v: 0.83, lbl: "0" },
                { v: 0.6, lbl: "-6" },
                { v: 0.4, lbl: "-12" },
                { v: 0.2, lbl: "-24" },
                { v: 0.05, lbl: "-48" },
                { v: 0.0, lbl: "-∞" }
            ];

            dbPoints.forEach(p => {
                const ty = cy + ((1.0 - p.v) * trackH);
                const isMajor = p.lbl === "0" || p.lbl === "+6" || p.lbl === "-∞";
                ctx.fillStyle = active ? (isMajor ? "#aaa" : "#555") : "#333";
                ctx.fillRect(cx - 18, ty, isMajor ? 8 : 4, 1);
                if (isMajor || p.lbl === "-12") {
                    ctx.fillText(p.lbl, cx - 22, ty + 3);
                }
                ctx.fillRect(cx + 10, ty, isMajor ? 8 : 4, 1);
            });
            ctx.restore();

            ctx.strokeStyle = "rgba(255,255,255,0.05)";
            ctx.lineWidth = 1;
            ctx.strokeRect(cx - trackW / 2 - 0.5, cy - 0.5, trackW + 1, trackH + 1);

            const slotGrad = ctx.createLinearGradient(cx - trackW / 2, cy, cx + trackW / 2, cy);
            slotGrad.addColorStop(0, "#000");
            slotGrad.addColorStop(0.5, "#0a0a0a");
            slotGrad.addColorStop(1, "#000");
            ctx.fillStyle = slotGrad;
            ctx.beginPath();
            ctx.roundRect(cx - trackW / 2, cy, trackW, trackH, 2);
            ctx.fill();

            ctx.strokeStyle = "rgba(0,0,0,0.8)";
            ctx.lineWidth = 1;
            ctx.stroke();

            const safeVal = Math.max(0, Math.min(1, val));
            const indicatorY = cy + ((1.0 - safeVal) * trackH);
            const capX = cx - capW / 2;
            const capY = indicatorY - capH / 2;

            ctx.save();
            ctx.shadowColor = "rgba(0,0,0,0.9)";
            ctx.shadowBlur = 15;
            ctx.shadowOffsetY = 8;
            ctx.shadowOffsetX = 2;

            const bodyGrad = ctx.createLinearGradient(capX, capY, capX + capW, capY);
            bodyGrad.addColorStop(0, "#0a0a0a");
            bodyGrad.addColorStop(0.1, "#252525");
            bodyGrad.addColorStop(0.25, "#1a1a1a");
            bodyGrad.addColorStop(0.5, "#222");
            bodyGrad.addColorStop(0.75, "#1a1a1a");
            bodyGrad.addColorStop(0.9, "#252525");
            bodyGrad.addColorStop(1, "#0a0a0a");

            ctx.fillStyle = active ? bodyGrad : "#121212";
            this.drawRect(ctx, capX, capY, capW, capH, 1.5);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;
            ctx.shadowOffsetX = 0;

            ctx.strokeStyle = "rgba(255,255,255,0.12)";
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(capX + 1, capY + 1);
            ctx.lineTo(capX + capW - 1, capY + 1);
            ctx.stroke();

            ctx.strokeStyle = "rgba(0,0,0,0.5)";
            ctx.beginPath();
            ctx.moveTo(capX + 1, capY + capH - 0.5);
            ctx.lineTo(capX + capW - 1, capY + capH - 0.5);
            ctx.stroke();

            ctx.fillStyle = "rgba(0,0,0,0.4)";
            for (let s = 1; s <= 4; s++) {
                const ofs = s * 5;
                ctx.fillRect(capX + 3, indicatorY - 1 - ofs, capW - 6, 1);
                ctx.fillRect(capX + 3, indicatorY + 1 + ofs, capW - 6, 1);
            }

            const indCol = active ? "#ff4400" : "#662200";
            ctx.fillStyle = indCol;
            if (active) {
                ctx.shadowColor = indCol;
                ctx.shadowBlur = 8;
            }
            ctx.fillRect(capX + 1, indicatorY - 1.5, capW - 2, 3);

            if (active) {
                ctx.shadowBlur = 0;
                ctx.fillStyle = "#ffaa88";
                ctx.fillRect(cx - 4, indicatorY - 0.5, 8, 1);
            }
            ctx.restore();

            ctx.save();
            ctx.translate(cx, cy - 18);
            ctx.textAlign = "center";
            ctx.font = "bold 10px monospace";
            ctx.fillStyle = "rgba(255,255,255,0.05)";
            ctx.fillText(label.toUpperCase(), 0, 1);
            ctx.fillStyle = active ? "#999" : "#444";
            ctx.fillText(label.toUpperCase(), 0, 0);
            ctx.restore();
        };

        nodeType.prototype.drawVFD = function (ctx, layout) {
            const { panelX } = layout;
            const dispX = panelX + 20;
            const dispY = 28;
            const dispW = 160;
            const dispH = 60;

            ctx.save();
            ctx.translate(dispX, dispY);

            // === OUTER BEZEL (Premium metal frame) ===
            const bezelGrad = ctx.createLinearGradient(0, -6, 0, dispH + 6);
            bezelGrad.addColorStop(0, "#3a3a3a");
            bezelGrad.addColorStop(0.5, "#1a1a1a");
            bezelGrad.addColorStop(1, "#2a2a2a");
            ctx.fillStyle = bezelGrad;
            this.drawRect(ctx, -6, -6, dispW + 12, dispH + 12, 6);
            ctx.fill();

            // Bezel highlight
            ctx.strokeStyle = "rgba(255,255,255,0.08)";
            ctx.lineWidth = 1;
            ctx.stroke();

            // === INNER DISPLAY (Dark LCD) ===
            ctx.fillStyle = "#050a08";
            ctx.shadowColor = "rgba(0,0,0,0.9)";
            ctx.shadowBlur = 8;
            ctx.shadowOffsetY = 3;
            this.drawRect(ctx, 0, 0, dispW, dispH, 3);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;

            // === SCANLINES (CRT/LCD effect) ===
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, dispW, dispH);
            ctx.clip();
            ctx.fillStyle = "rgba(0, 30, 20, 0.15)";
            for (let i = 0; i < dispH; i += 2) {
                ctx.fillRect(0, i, dispW, 1);
            }
            ctx.restore();

            // === DISPLAY VALUES ===
            let valStr = !this.isPlay ? Number(this.bpm).toFixed(0) : ((this.currentStep || 0) + 1).toString().padStart(2, '0');
            let labelText = !this.isPlay ? "BPM" : "STEP";
            let displayColor = !this.isPlay ? "#00ff88" : "#44ffff";  // Green for BPM, Cyan for Step

            if (this.isLoading) {
                valStr = "---";
                labelText = "LOAD";
                displayColor = "#ffaa00";
            }

            // === GHOST DIGITS (Off segments) ===
            ctx.font = "bold 36px 'Courier New', monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const cx = dispW / 2;
            const cy = dispH / 2 - 2;

            ctx.fillStyle = "rgba(0, 255, 100, 0.03)";
            ctx.fillText("888", cx, cy);

            // === MAIN VALUE (Glowing) ===
            // Outer glow
            ctx.shadowColor = displayColor;
            ctx.shadowBlur = 25;
            ctx.fillStyle = displayColor;
            ctx.globalAlpha = 0.3;
            ctx.fillText(valStr, cx, cy);
            ctx.globalAlpha = 1.0;

            // Inner glow
            ctx.shadowBlur = 10;
            ctx.fillStyle = displayColor;
            ctx.fillText(valStr, cx, cy);

            // Bright core
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = 0.8;
            ctx.fillText(valStr, cx, cy);
            ctx.globalAlpha = 1.0;

            // === LABEL (Bottom right) ===
            ctx.font = "bold 9px sans-serif";
            ctx.fillStyle = displayColor;
            ctx.globalAlpha = 0.5;
            ctx.textAlign = "right";
            ctx.fillText(labelText, dispW - 8, dispH - 8);
            ctx.globalAlpha = 1.0;

            // === UP/DOWN ARROWS (Interactive indicator) ===
            if (!this.isPlay) {
                const arrowX = 18;
                const arrowY = cy;
                const arrowSize = 6;
                const isHoverBPM = this.hoverHit && this.hoverHit.id === 'bpm';

                ctx.fillStyle = isHoverBPM ? "#00ff88" : "rgba(0, 255, 136, 0.4)";
                if (isHoverBPM) {
                    ctx.shadowColor = "#00ff88";
                    ctx.shadowBlur = 8;
                }

                // Up arrow
                ctx.beginPath();
                ctx.moveTo(arrowX, arrowY - 12);
                ctx.lineTo(arrowX - arrowSize, arrowY - 5);
                ctx.lineTo(arrowX + arrowSize, arrowY - 5);
                ctx.closePath();
                ctx.fill();

                // Down arrow
                ctx.beginPath();
                ctx.moveTo(arrowX, arrowY + 12);
                ctx.lineTo(arrowX - arrowSize, arrowY + 5);
                ctx.lineTo(arrowX + arrowSize, arrowY + 5);
                ctx.closePath();
                ctx.fill();

                ctx.shadowBlur = 0;
            }

            // === BEAT INDICATOR (Pulses on downbeat) ===
            if (this.isPlay && this.currentStep % 4 === 0) {
                ctx.fillStyle = displayColor;
                ctx.shadowColor = displayColor;
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(dispW - 15, 12, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            }

            // === GLASS REFLECTION ===
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, dispW, dispH);
            ctx.clip();
            const glass = ctx.createLinearGradient(0, 0, dispW * 0.5, dispH);
            glass.addColorStop(0, "rgba(255,255,255,0.04)");
            glass.addColorStop(0.3, "rgba(255,255,255,0.02)");
            glass.addColorStop(0.5, "transparent");
            ctx.fillStyle = glass;
            ctx.fillRect(0, 0, dispW, dispH * 0.6);
            ctx.restore();

            ctx.restore();
        };


        nodeType.prototype.onDrawForeground = function (ctx) {
            if (!this.size) return;

            if (this.isPlay && this.selectedPads && this.selectedPads.size > 0) {
                this.selectedPads.clear();
            }

            const layout = this._getLayout();
            if (!layout) return;

            const {
                gridTotalW, gridTotalH, seqX, panelX, padX, padY, padSize, gap
            } = layout;

            if (this.isPlay && !this.draggingKnob) {
                const playPage = Math.floor((this.currentStep || 0) / 16);
                if (this.seqPage !== playPage) {
                    this.seqPage = playPage;
                    this.lastStateJSON = "";
                }
            }

            if (!this.selectedPads || !(this.selectedPads instanceof Set)) {
                this.selectedPads = new Set(Array.isArray(this.selectedPads) ? this.selectedPads : []);
            }

            const currentState = {
                w: this.size[0],
                h: this.size[1],
                gridTotalW: gridTotalW,
                gridTotalH: gridTotalH,
                seqX: seqX,
                panelX: panelX,
                padY: padY,
                kit: this.kit,
                gridSize: this.gridSize
            };

            const stateJSON = JSON.stringify(currentState);

            if (stateJSON !== this.lastStateJSON) {
                const html = getDesign(this.size[0], this.size[1], currentState);
                const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${this.size[0]}" height="${this.size[1]}">
                                <foreignObject width="100%" height="100%">${html}</foreignObject>
                             </svg>`;
                const blob = new Blob([svg], { type: 'image/svg+xml' });
                const url = URL.createObjectURL(blob);
                this.img.src = url;
                if (this.lastUrl) URL.revokeObjectURL(this.lastUrl);
                this.lastUrl = url;
                this.lastStateJSON = stateJSON;
            }

            if (this.img && this.img.complete && this.img.naturalWidth > 0) {
                ctx.drawImage(this.img, 0, 0);
            }

            ctx.save();
            ctx.translate(25, 25);
            ctx.font = "bold 14px monospace";
            ctx.textBaseline = "middle";

            if (this.isEditingFilename) {
                ctx.fillStyle = "#fff";

                const text = this.filename.toUpperCase();
                ctx.fillText(text, 0, 0);

                if (Math.floor(Date.now() / 500) % 2 === 0) {
                    const validCursor = Math.max(0, Math.min(this.filenameCursor, text.length));
                    const textBeforeCursor = text.substring(0, validCursor);
                    const cursorX = ctx.measureText(textBeforeCursor).width;
                    ctx.fillRect(cursorX, -7, 2, 14);
                }

                ctx.shadowColor = "#fff";
                ctx.shadowBlur = 8;
                ctx.fillText(text, 0, 0);
            } else {
                ctx.fillStyle = "#aaa";
                ctx.shadowColor = "rgba(0,0,0,1)";
                ctx.shadowOffsetY = 1;
                ctx.shadowBlur = 1;
                ctx.fillText(this.filename.toUpperCase() || "UNTITLED", 0, 0);
            }
            ctx.restore();

            // --- DRAW PADS ---

            ctx.save();
            const platePad = 12;
            ctx.beginPath();
            ctx.roundRect(padX - platePad, padY - platePad, gridTotalW + (platePad * 2), gridTotalH + (platePad * 2), 12);

            const plateGrad = ctx.createLinearGradient(padX, padY, padX, padY + gridTotalH);
            plateGrad.addColorStop(0, "#141414");
            plateGrad.addColorStop(1, "#0a0a0a");
            ctx.fillStyle = plateGrad;
            ctx.fill();

            ctx.strokeStyle = "rgba(0,0,0,0.8)";
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.strokeStyle = "rgba(255,255,255,0.1)";
            ctx.beginPath();
            ctx.roundRect(padX - platePad + 1, padY - platePad + 1, gridTotalW + (platePad * 2) - 2, gridTotalH + (platePad * 2) - 2, 11);
            ctx.stroke();

            ctx.restore();

            const totalPads = this.gridSize * this.gridSize;
            for (let i = 0; i < totalPads; i++) this.drawPadOverlay(ctx, i, 'base', layout);

            if (this.selectedPads) this.selectedPads.forEach(i => {
                const isMomentary = (this.pressedPad === i) || (this.playbackPads && this.playbackPads.has(i));
                if (!isMomentary) {
                    this.drawPadOverlay(ctx, i, 'selected', layout);
                }
            });

            if (this.pressedPad !== -1) this.drawPadOverlay(ctx, this.pressedPad, 'pressed', layout);

            if (this.hoverHit && this.hoverHit.type === 'pad') {
                if (!this.selectedPads.has(this.hoverHit.index) && this.pressedPad !== this.hoverHit.index) {
                    this.drawPadOverlay(ctx, this.hoverHit.index, 'hover', layout);
                }
            }
            if (this.playbackPads) this.playbackPads.forEach(i => this.drawPadOverlay(ctx, i, 'pressed', layout));


            const seqH = gridTotalH;
            const stepGap = LAYOUT.STEP_GAP;

            let stepH = (seqH - (15 * stepGap)) / 16;
            stepH = Math.max(8, stepH);

            const totalStepsHeight = (stepH * 16) + (stepGap * 15);
            const seqWReal = 50;
            const selectedPadIdx = (this.selectedPads && this.selectedPads.size > 0) ? [...this.selectedPads][0] : -1;
            const btnStartX = seqX + 10;
            const btnStartY = padY;
            ctx.save();
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";

            if (selectedPadIdx !== -1) {
                ctx.font = "bold 10px sans-serif";
                ctx.fillStyle = "#666";
                ctx.shadowColor = "rgba(255,255,255,0.1)";
                ctx.shadowOffsetY = 1;
                ctx.fillText(`PAD ${selectedPadIdx + 1}`, seqX + 35, padY - 6);
                ctx.shadowColor = "transparent";
            }
            const totalPages = Math.ceil(this.stepCount / 16);
            if (totalPages > 1) {
                const pgBtnX = seqX + 5;
                const pgBtnY = padY - 22;
                const pgBtnW = 60;
                const pgBtnH = 16;

                const isPgHover = (this.hoverHit && this.hoverHit.type === 'page');

                ctx.save();
                ctx.fillStyle = "#050505";
                ctx.beginPath();
                ctx.roundRect(pgBtnX, pgBtnY, pgBtnW, pgBtnH, 4);
                ctx.fill();

                ctx.fillStyle = isPgHover ? "#333" : "#222";
                if (isPgHover) {
                    ctx.shadowColor = "#ffaa00";
                    ctx.shadowBlur = 5;
                }
                ctx.beginPath();
                ctx.roundRect(pgBtnX + 1, pgBtnY + 1, pgBtnW - 2, pgBtnH - 2, 3);
                ctx.fill();
                ctx.shadowBlur = 0;

                ctx.font = "bold 9px sans-serif";
                ctx.fillStyle = isPgHover ? "#fff" : "#ffaa00";
                ctx.fillText(`PAGE ${this.seqPage + 1}/${totalPages}`, seqX + 35, pgBtnY + pgBtnH - 4);

                ctx.restore();
            }
            ctx.restore();
            for (let i = 0; i < 16; i++) {
                const absStep = i + (this.seqPage * 16);
                if (absStep >= this.stepCount) break;

                let isActive = false;
                const isPlayhead = (this.isPlay && this.currentStep === absStep);
                const isStepHover = (this.hoverHit && this.hoverHit.type === 'step' && this.hoverHit.index === i);

                let stepColor = "#ff9900";
                let dotColors = [];

                if (selectedPadIdx !== -1) {
                    // Single Pad Mode
                    isActive = this.sequence.some(n => n.step === absStep && n.pad === selectedPadIdx);
                    stepColor = PAD_COLORS[selectedPadIdx % 16] || "#ff9900";
                } else {
                    // Overview Mode: Gather colors of all pads active on this step
                    const stepNotes = this.sequence.filter(n => n.step === absStep);
                    if (stepNotes.length > 0) {
                        dotColors = stepNotes.map(n => PAD_COLORS[n.pad % 16]);
                        isActive = false; // Don't light up whole button, use dots
                    } else {
                        isActive = false;
                    }
                }

                this.drawStepBtn(ctx, i, absStep, isActive, isPlayhead, isStepHover, stepColor, dotColors, layout);
            }

            // --- RIGHT PANEL CONTROLS ---
            const panelStartX = panelX;

            // A. KNOBS (TOP)
            const pitchVal = (this.pitch - 0.1) / (2.0 - 0.1);
            this.drawKnob(ctx, layout.pitchX, layout.knobsY, pitchVal);
            this.drawKnob(ctx, layout.swingX, layout.knobsY, this.swing);

            // Knob Labels
            ctx.fillStyle = "#888";
            ctx.font = "bold 9px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";
            ctx.fillText("PITCH", layout.pitchX, layout.knobsY - 25);
            ctx.fillText("SWING", layout.swingX, layout.knobsY - 25);

            // C. MIXER SECTION (DUAL FADERS) - MIDDLE
            // PAD VOLUME (Left)
            const selPadIdx = (this.selectedPads && this.selectedPads.size > 0) ? [...this.selectedPads][0] : -1;
            const padVolVal = (selPadIdx !== -1 && this.padVolumes) ? this.padVolumes[selPadIdx] : 0;
            const isPadActive = (selPadIdx !== -1);

            this.drawFader(ctx, panelStartX + 50, padVolVal, "PAD VOL", isPadActive, layout);

            // MASTER VOLUME (Right)
            this.drawFader(ctx, panelStartX + 150, this.masterVol, "MASTER", true, layout);

            // B. BUTTONS SECTION - BOTTOM
            const btnStart = layout.btnStartY || 375;
            const btnH = 28;
            const rowGap = 35; // tighter spacing

            // 1. PROJECT ROW (Save | Load)
            const projY = btnStart;
            const halfW = 73;
            const splitGap = 4;
            this.drawBtn(ctx, projY, "SAVE", false, "#44ccff", layout, { x: panelStartX + 25, w: halfW, h: btnH });
            this.drawBtn(ctx, projY, "LOAD", false, "#ffaa00", layout, { x: panelStartX + 25 + halfW + splitGap, w: halfW, h: btnH });

            // 2. TRANSPORT ROW (Play | Rec)
            const transportY = btnStart + rowGap;
            this.drawBtn(ctx, transportY, this.isPlay ? "PLAYING" : "PLAY", this.isPlay, "#ff4400", layout, { x: panelStartX + 25, w: halfW, h: btnH });
            this.drawBtn(ctx, transportY, this.isRec ? "RECORDING" : "REC", this.isRec, "#ff0000", layout, { x: panelStartX + 25 + halfW + splitGap, w: halfW, h: btnH });

            // 3. KIT SELECTOR
            const kitY = btnStart + rowGap * 2;
            this.drawBtn(ctx, kitY, "KIT: " + this.kit.toUpperCase(), false, "#ffaa00", layout, { x: panelStartX + 25, w: 150, h: btnH });

            // 4. CONTEXT / GLOBAL
            const contextY = btnStart + rowGap * 3; // Y=480

            if (this.selectedPads && this.selectedPads.size > 0) {
                const selPad = [...this.selectedPads][0];
                const soundData = this.loadedKitData?.[selPad] || this.loadedKitData?.[String(selPad)];
                const soundName = soundData?.name || "No Sound";
                const isCustom = soundData?.custom === true;
                const shortName = soundName.length > 12 ? soundName.substring(0, 10) + ".." : soundName;

                const btnX = layout.btnX;
                const btnW = layout.btnW;

                if (isCustom) {
                    // Custom Sound: Name Label + Split Actions
                    // Name Label (Screen style)
                    ctx.fillStyle = "#050505";
                    ctx.beginPath();
                    ctx.roundRect(btnX, contextY, btnW, 16, 4);
                    ctx.fill();

                    ctx.shadowColor = "rgba(0, 255, 100, 0.2)";
                    ctx.shadowBlur = 4;
                    ctx.font = "bold 9px sans-serif";
                    ctx.fillStyle = "#4f4";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText(`★ ${shortName.toUpperCase()}`, btnX + btnW / 2, contextY + 8);
                    ctx.shadowBlur = 0;
                    ctx.textBaseline = "alphabetic";

                    // Split Buttons: Change | Reset (Y=502)
                    const splitY = contextY + 22;
                    const splitW = btnW / 2 - 2;
                    this.drawBtn(ctx, splitY, "CHANGE", false, "#44ccff", layout, { x: btnX, w: splitW, h: btnH });
                    this.drawBtn(ctx, splitY, "RESET", false, "#ffaa00", layout, { x: btnX + splitW + 4, w: splitW, h: btnH });

                } else {
                    // Default Sound: Name Label + Load Button
                    ctx.fillStyle = "#050505";
                    ctx.beginPath();
                    ctx.roundRect(btnX, contextY, btnW, 16, 4);
                    ctx.fill();
                    ctx.font = "bold 9px sans-serif";
                    ctx.fillStyle = "#666";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText(shortName.toUpperCase(), btnX + btnW / 2, contextY + 8);
                    ctx.textBaseline = "alphabetic";

                    // Load Button (Y=502)
                    this.drawBtn(ctx, contextY + 22, "LOAD SOUND", false, "#44ccff", layout, { x: btnX, w: btnW, h: btnH });
                }

            } else {
                // Global: GRID Info (Split Row)
                // STEPS | PADS
                this.drawBtn(ctx, contextY, `STEPS: ${this.stepCount}`, false, "#44ccff", layout, { x: panelStartX + 25, w: halfW, h: btnH });
                this.drawBtn(ctx, contextY, `PADS: ${this.gridSize}x${this.gridSize}`, false, "#44ccff", layout, { x: panelStartX + 25 + halfW + splitGap, w: halfW, h: btnH });
            }

            // Row at BOTTOM: SHOW ICONS toggle (left) + CLEAR button (right)
            const footerY = this.size[1] - 35;
            ctx.save();
            ctx.font = "bold 9px sans-serif";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = this.showIcons ? "#888" : "#555";
            const check = this.showIcons ? "▣" : "▢";
            ctx.fillText(`${check} ICONS`, panelStartX + 15, footerY + 8);
            ctx.restore();

            // CLEAR button
            const totalNotes = this.sequence.length;
            if (totalNotes > 0) {
                ctx.save();
                ctx.fillStyle = "#331111";
                ctx.beginPath();
                ctx.roundRect(panelStartX + 100, footerY, 85, 18, 4);
                ctx.fill();
                ctx.strokeStyle = "#ff4444";
                ctx.lineWidth = 1;
                ctx.stroke();

                ctx.font = "bold 9px sans-serif";
                ctx.fillStyle = "#ff6666";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(`CLEAR (${totalNotes})`, panelStartX + 142, footerY + 9);
                ctx.restore();
            }



            this.drawVFD(ctx, layout);
            this._drawScrew(ctx, panelStartX + 10, 10);
            this._drawScrew(ctx, panelStartX + 190, 10);
            this._drawScrew(ctx, panelStartX + 10, this.size[1] - 10);
            this._drawScrew(ctx, panelStartX + 190, this.size[1] - 10);

            this._drawNoise(ctx, panelStartX, 0, 200, this.size[1]);

            if (this.pressedPad !== -1) {
                this.pressedPad = -1;
            }

            this.drawSoundPicker(ctx);
        };
        nodeType.prototype.getHit = function ({ x, y }) {
            const layout = this._getLayout();
            if (!layout) return null;

            const {
                padX, padY, padSize, gap, gridTotalW, gridTotalH, seqX, panelX,
                btnW, btnH, btnX,
                knobR, knobsY, pitchX, swingX,
                faderY, trackH
            } = layout;

            if (x >= padX && x <= padX + gridTotalW &&
                y >= padY && y <= padY + gridTotalH) {
                const col = Math.floor((x - padX) / (padSize + gap));
                const row = Math.floor((y - padY) / (padSize + gap));
                const relX = (x - padX) % (padSize + gap);
                const relY = (y - padY) % (padSize + gap);
                if (col >= 0 && col < this.gridSize && row >= 0 && row < this.gridSize && relX <= padSize && relY <= padSize) {
                    return { type: 'pad', index: (row * this.gridSize) + col };
                }
            }

            const seqH = gridTotalH;
            const stepGap = LAYOUT.STEP_GAP;
            const stepH = (seqH - (15 * stepGap)) / 16;
            const totalStepsHeight = (stepH * 16) + (stepGap * 15);
            const seqWReal = 50;
            const btnStartX = seqX + 10;
            const btnStartY = padY + (seqH - totalStepsHeight) / 2 + 8;

            if (x >= seqX + 5 && x <= seqX + 65 && y >= padY - 22 && y <= padY - 6) return { type: 'page' };

            if (x >= btnStartX && x <= btnStartX + seqWReal &&
                y >= btnStartY && y <= btnStartY + (stepH * 16 + stepGap * 15)) {
                const step = Math.floor((y - btnStartY) / (stepH + stepGap));
                if (step >= 0 && step < 16) {
                    return { type: 'step', index: step };
                }
            }

            if (y >= 0 && y <= 45 && x >= 0 && x < panelX) {
                return { type: 'ui', id: 'filename_edit' };
            }

            if (x < panelX) return null;
            if (x >= btnX && x <= btnX + btnW) {
                const btnStart = layout.btnStartY || 375;
                const rowGap = 35;
                const btnH = 28;

                if (y >= btnStart && y <= btnStart + btnH) {
                    const midX = btnX + btnW / 2;
                    if (x < midX) return { type: 'act', id: 'save_proj' };
                    else return { type: 'act', id: 'load_proj' };
                }

                if (y >= btnStart + rowGap && y <= btnStart + rowGap + btnH) {
                    const midX = btnX + btnW / 2;
                    if (x < midX) return { type: 'act', id: 'play' };
                    else return { type: 'act', id: 'rec' };
                }

                if (y >= btnStart + rowGap * 2 && y <= btnStart + rowGap * 2 + btnH) {
                    return { type: 'act', id: 'kit' };
                }

                const smartY = btnStart + rowGap * 3;

                if (this.selectedPads && this.selectedPads.size > 0) {
                    const selPad = [...this.selectedPads][0];
                    const padKey = selPad % 16;
                    const soundData = this.loadedKitData?.[padKey] || this.loadedKitData?.[String(padKey)];
                    const isCustom = soundData?.custom === true;

                    if (y >= smartY && y <= smartY + 60) {


                        if (isCustom) {
                            if (y >= smartY + 22 && y <= smartY + 50) {
                                const midX = btnX + btnW / 2;
                                if (x < midX) return { type: 'act', id: 'load_sound' };
                                else return { type: 'act', id: 'reset_sound' };
                            }
                            if (y >= smartY && y < smartY + 22) return { type: 'act', id: 'load_sound' };
                        } else {
                            if (y >= smartY + 22 && y <= smartY + 50) return { type: 'act', id: 'load_sound' };
                        }
                    }
                } else {
                    if (y >= smartY && y <= smartY + btnH) {
                        const midX = btnX + btnW / 2;
                        if (x < midX) return { type: 'act', id: 'steps' };
                        else return { type: 'act', id: 'pads' };
                    }
                }
            }

            const footerY = this.size[1] - 35;
            if (x >= panelX + 10 && x <= panelX + 90 && y >= footerY && y <= footerY + 18) {
                return { type: 'act', id: 'toggle_icons' };
            }

            if (this.sequence.length > 0 && x >= panelX + 100 && x <= panelX + 190 && y >= footerY && y <= footerY + 18) {
                return { type: 'act', id: 'clear_all' };
            }

            if (x >= panelX + 20 && x <= panelX + 180 && y >= 20 && y <= 100) {
                return { type: 'knob', id: 'bpm' };
            }

            let dx = x - pitchX; let dy = y - knobsY;
            if (dx * dx + dy * dy < knobR * knobR) return { type: 'knob', id: 'pitch' };

            dx = x - swingX; dy = y - knobsY;
            if (dx * dx + dy * dy < knobR * knobR) return { type: 'knob', id: 'swing' };

            if (x >= panelX + 25 && x <= panelX + 75 && y >= faderY - 10 && y <= faderY + trackH + 20) {
                return { type: 'knob', id: 'pad_vol' };
            }
            if (x >= panelX + 125 && x <= panelX + 175 && y >= faderY - 10 && y <= faderY + trackH + 20) {
                return { type: 'knob', id: 'vol' };
            }

            return null;
        };

        nodeType.prototype.handleButton = function (id) {
            let needsUpdate = false;

            if (id === 'play') {
                this.isPlay = !this.isPlay;
                this.isPlay ? this.startSequencer() : this.stopSequencer();

                if (this.isPlay) {
                    this.selectedPads.clear();
                }
                needsUpdate = true;
            }
            if (id === 'rec') {
                this.isRec = !this.isRec;
                needsUpdate = true;
            }
            if (id === 'kit') {
                this.cycleKit();
                needsUpdate = true;
            }
            if (id === 'save_proj') {
                this.saveProject();
                needsUpdate = true;
            }
            if (id === 'load_proj') {
                this.loadProject();
                needsUpdate = true;
            }

            if (id === 'steps') {
                this.stepCount = (this.stepCount === 16) ? 32 : (this.stepCount === 32) ? 64 : 16;
                this.seqPage = 0;
                needsUpdate = true;
            }
            if (id === 'pads') {
                this.gridSize = (this.gridSize === 4) ? 8 : 4;
                needsUpdate = true;
            }
            if (id === 'load_sound') {
                this.openSoundPicker();
            }
            if (id === 'reset_sound') {
                // Reset custom sound to default kit sound
                if (this.selectedPads.size > 0) {
                    const pad = [...this.selectedPads][0];

                    fetch('/drumpad/clear', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            pad_index: pad,
                            kit: this.kit
                        })
                    })
                        .then(r => r.json())
                        .then(data => {
                            if (data.status === 'ok') {
                                this.loadKit(this.kit);
                            }
                        })
                        .catch(e => console.error('[DrumPad] Failed to reset:', e));

                    needsUpdate = true;
                }
            }
            if (id === 'clear_all') {
                this.sequence = [];
                needsUpdate = true;
            }
            if (id === 'toggle_icons') {
                this.showIcons = !this.showIcons;
            }

            this.setDirtyCanvas(true);
            if (needsUpdate) {
                this.updateOutput();
            }
        };

        nodeType.prototype.handlePad = function (idx) {
            let soundData = null;
            if (this.loadedKitData) {
                soundData = this.loadedKitData[idx] || this.loadedKitData[String(idx)];
            }

            if (this.audio && soundData && soundData.path) {
                let padVol = 0.8;
                if (Array.isArray(this.padVolumes)) {
                    padVol = this.padVolumes[idx] !== undefined ? this.padVolumes[idx] : 0.8;
                } else if (this.padVolumes && typeof this.padVolumes === 'object') {
                    padVol = this.padVolumes[idx] !== undefined ? this.padVolumes[idx] : 0.8;
                }

                const finalVolume = (this.masterVol || 0.8) * (Number(padVol) || 0.8);
                const safeVolume = isFinite(finalVolume) ? finalVolume : 0.8;
                const safePitch = isFinite(this.pitch) ? this.pitch : 1.0;

                this.audio.playSound(soundData.path, safeVolume, safePitch, `pad_${idx}`);
            }

            if (this.isRec) {
                if (this.isPlay) {
                    const currentStep = this.currentStep || 0;
                    if (!this.sequence.some(n => n.step === currentStep && n.pad === idx)) {
                        this.sequence.push({ step: currentStep, pad: idx });
                    }
                } else {
                    const step = this.editStep || 0;
                    if (!this.sequence.some(n => n.step === step && n.pad === idx)) {
                        this.sequence.push({ step: step, pad: idx });
                        this.editStep = (step + 1) % this.stepCount;
                        this.seqPage = Math.floor(this.editStep / 16);
                    }
                }
                this.updateOutput();
                this.setDirtyCanvas(true);
            }
        };

        nodeType.prototype.toggleStep = function (stepIdx) {
            if (this.selectedPads.size === 0) return;
            const padIdx = [...this.selectedPads][0];
            const existingIdx = this.sequence.findIndex(n => n.step === stepIdx && n.pad === padIdx);
            if (existingIdx !== -1) {
                this.sequence.splice(existingIdx, 1);
            } else {
                this.sequence.push({ step: stepIdx, pad: padIdx });
                const soundData = this.loadedKitData?.[padIdx] || this.loadedKitData?.[String(padIdx)];
                if (this.audio && soundData?.path) {
                    this.audio.playSound(soundData.path, this.masterVol, this.pitch, "preview");
                }
            }
            this.setDirtyCanvas(true);
            this.updateOutput();
        };

        nodeType.prototype.startSequencer = function () {
            if (this.timerID) cancelAnimationFrame(this.timerID);
            this.lastStepTime = performance.now();
            this.currentStep = 0;
            const loop = () => {
                if (!this.isPlay) return;
                const now = performance.now();
                const stepDuration = (60000 / this.bpm) / 4;
                if (now - this.lastStepTime >= stepDuration) {
                    this.lastStepTime = now;
                    this.triggerStep(this.currentStep);
                    this.currentStep = (this.currentStep + 1) % this.stepCount;
                    this.setDirtyCanvas(true);
                }
                this.timerID = requestAnimationFrame(loop);
            };
            this.timerID = requestAnimationFrame(loop);
        };

        nodeType.prototype.stopSequencer = function () {
            if (this.timerID) cancelAnimationFrame(this.timerID);
            this.currentStep = 0;
            this.editStep = 0;
            this.setDirtyCanvas(true);
        };

        nodeType.prototype.triggerStep = function (step) {
            const notes = this.sequence.filter(n => n.step === step);
            if (notes.length > 0) {
                const padsToFlash = [];
                notes.forEach(note => {
                    const soundIdx = note.pad;
                    const soundData = this.loadedKitData?.[soundIdx] || this.loadedKitData?.[String(soundIdx)];
                    if (this.audio && soundData?.path) {
                        const padVol = this.padVolumes ? this.padVolumes[note.pad] : 1.0;
                        this.audio.playSound(soundData.path, this.masterVol * padVol, this.pitch, `seq_${step}_${note.pad}`);
                    }
                    padsToFlash.push(note.pad);
                });
                this.playbackPads = new Set(padsToFlash);
                this.setDirtyCanvas(true);
                setTimeout(() => { if (this.playbackPads) { this.playbackPads.clear(); this.setDirtyCanvas(true); } }, 100);
            }
        };

        nodeType.prototype.cycleKit = async function () {
            try {
                const response = await fetch('/drumpad/kits');
                if (response.ok) {
                    const data = await response.json();
                    const kits = data.kits || ["90s MPC"];

                    let idx = kits.indexOf(this.kit);
                    if (idx === -1) idx = 0;

                    const nextIdx = (idx + 1) % kits.length;
                    const nextKit = kits[nextIdx];
                    await this.loadKit(nextKit);
                }
            } catch (e) {
                console.error("[DrumPad] Error cycling kits:", e);
                let idx = KITS.indexOf(this.kit);
                idx = (idx + 1) % KITS.length;
                this.loadKit(KITS[idx]);
            }
        };

        nodeType.prototype.loadKit = async function (kitName) {
            this.kit = kitName;
            this.isLoading = true;
            this.setDirtyCanvas(true);
            try {
                const response = await fetch(`/drumpad/kit/${kitName}`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.sounds) {
                        this.loadedKitData = data.sounds;

                    }
                }
            } catch (e) {
                console.error("Kit Load Error", e);
            } finally {
                this.isLoading = false;
            }
            this.setDirtyCanvas(true);
            this.updateOutput();
        };

        nodeType.prototype.updateOutput = function () {
            const activeMode = (this.sequence && this.sequence.length > 0) ? "sequence" : (this.playbackMode || "single");

            const vols = {};
            if (Array.isArray(this.padVolumes)) {
                this.padVolumes.forEach((v, i) => { vols[i] = v; });
            } else if (this.padVolumes && typeof this.padVolumes === 'object') {
                Object.assign(vols, this.padVolumes);
            }

            const stateData = {
                selected_pads: Array.from(this.selectedPads),
                sequence: this.sequence,
                kit: this.kit,
                bpm: this.bpm,
                master_volume: this.masterVol,
                volumes: vols,
                filename: this.filename,
                pitch: this.pitch,
                swing: this.swing,
                mode: activeMode
            };

            if (this.widgets) {
                const widget = this.widgets.find(w => w.name === "pad_state");
                if (widget) {
                    widget.value = JSON.stringify(stateData);
                } else {
                    console.warn("[DrumPad] pad_state widget not found!", this.widgets.map(w => w.name));
                }
                this.onResize?.(this.size);
                app.graph.setDirtyCanvas(true);
            }
        };

        nodeType.prototype.handleKey = function (e) {
            if (!this.isMouseOver) return;

            // SOUND PICKER - ESC to close
            if (this.showSoundPicker) {
                if (e.key === "Escape") {
                    this.closeSoundPicker();
                    e.preventDefault();
                    e.stopPropagation();
                }
                return; // Block other keys when picker is open
            }

            // FILENAME EDITING
            if (this.isEditingFilename) {
                e.preventDefault();
                e.stopPropagation();

                // Ensure cursor is within bounds
                if (typeof this.filenameCursor !== 'number') this.filenameCursor = this.filename.length;

                if (e.key === "Enter") {
                    this.isEditingFilename = false;
                    this.setDirtyCanvas(true);
                    this.updateOutput();
                    return;
                }

                if (e.key === "ArrowLeft") {
                    this.filenameCursor = Math.max(0, this.filenameCursor - 1);
                } else if (e.key === "ArrowRight") {
                    this.filenameCursor = Math.min(this.filename.length, this.filenameCursor + 1);
                } else if (e.key === "Home") {
                    this.filenameCursor = 0;
                } else if (e.key === "End") {
                    this.filenameCursor = this.filename.length;
                } else if (e.key === "Backspace") {
                    if (this.filenameCursor > 0) {
                        const pre = this.filename.slice(0, this.filenameCursor - 1);
                        const post = this.filename.slice(this.filenameCursor);
                        this.filename = pre + post;
                        this.filenameCursor--;
                    }
                } else if (e.key === "Delete") {
                    if (this.filenameCursor < this.filename.length) {
                        const pre = this.filename.slice(0, this.filenameCursor);
                        const post = this.filename.slice(this.filenameCursor + 1);
                        this.filename = pre + post;
                    }
                } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
                    // Insert character
                    const pre = this.filename.slice(0, this.filenameCursor);
                    const post = this.filename.slice(this.filenameCursor);
                    this.filename = pre + e.key + post;
                    this.filenameCursor++;
                }

                this.setDirtyCanvas(true);
                return; // Block other keys
            }

            const key = e.key.toLowerCase();
            if (key in KEYS) {
                e.preventDefault();
                e.stopPropagation();
                const padIdx = KEYS[key];
                this.pressedPad = padIdx;
                this.handlePad(padIdx);
                this.setDirtyCanvas(true);
            }
        };

        nodeType.prototype.handleKeyUp = function (e) {
            const key = e.key.toLowerCase();
            if (key in KEYS) {
                e.preventDefault();
                e.stopPropagation();
                if (this.pressedPad === KEYS[key]) {
                    this.pressedPad = -1;
                    this.setDirtyCanvas(true);
                }
            }
        };


        nodeType.prototype.openSoundPicker = async function () {
            this.showSoundPicker = true;
            this.pickerCategory = null;
            this.pickerScroll = 0;
            this.pickerSelectedSound = null;

            // Fetch sound library
            try {
                const response = await fetch('/drumpad/library');
                if (response.ok) {
                    const data = await response.json();
                    this.soundLibrary = data.library || {};
                } else {
                    console.error('[DrumPad] Failed to load sound library: HTTP', response.status);
                    this.soundLibrary = {};
                }
            } catch (e) {
                console.error('[DrumPad] Failed to load sound library:', e);
                this.soundLibrary = {};
            }
            this.setDirtyCanvas(true);
        };

        nodeType.prototype.closeSoundPicker = function () {
            this.showSoundPicker = false;
            this.pickerCategory = null;
            this.pickerScroll = 0;
            this.pickerSelectedSound = null;
            this.setDirtyCanvas(true);
        };

        nodeType.prototype.previewSound = function (soundPath, soundName) {
            // Play the sound for preview
            if (this.audio) {
                this.audio.loadSound(soundPath).then(() => {
                    this.audio.playSound(soundPath, this.masterVol, this.pitch, 'preview');
                }).catch(e => console.error('[DrumPad] Preview error:', e));
            }
            // Mark as selected for visual feedback
            this.pickerSelectedSound = { path: soundPath, name: soundName };
            this.setDirtyCanvas(true);
        };

        nodeType.prototype.assignSoundToPad = function (soundPath, soundName) {
            if (this.selectedPads.size === 0) return;

            const pad = [...this.selectedPads][0];
            if (!this.loadedKitData) this.loadedKitData = {};
            if (!this.padVolumes) this.padVolumes = new Array(64).fill(0.8);

            // Update local state immediately (absolute pad index)
            this.loadedKitData[pad] = {
                name: soundName || soundPath.split('/').pop(),
                path: soundPath,
                custom: true
            };

            // Preload and play preview
            if (this.audio) {
                this.audio.loadSound(soundPath).then(() => {
                    this.audio.playSound(soundPath, this.masterVol, this.pitch, 'preview');
                }).catch(e => console.error('[DrumPad] Preview error:', e));
            }

            // Save to server config (persistent storage)
            fetch('/drumpad/assign', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pad_index: pad,
                    file_path: soundPath,
                    kit: this.kit
                })
            })
                .then(r => r.json())
                .then(data => {
                    if (data.status !== 'ok') {
                        console.error('[DrumPad] Failed to save assignment:', data.error);
                    }
                })
                .catch(e => console.error('[DrumPad] Failed to save assignment:', e));

            this.closeSoundPicker();
            this.updateOutput();
        };

        nodeType.prototype.openFilePicker = function () {
            // Create hidden file input
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.wav,.mp3,.ogg,.flac,.m4a,.aac';
            input.style.display = 'none';

            // Cleanup function to remove input from DOM
            const cleanup = () => {
                if (input.parentNode) {
                    input.parentNode.removeChild(input);
                }
            };

            input.onchange = async (e) => {
                const file = e.target.files[0];
                if (!file) {
                    cleanup();
                    return;
                }

                // Upload file to server
                const formData = new FormData();
                formData.append('file', file);

                try {
                    const response = await fetch('/drumpad/upload', {
                        method: 'POST',
                        body: formData
                    });

                    if (response.ok) {
                        const data = await response.json();
                        this.assignSoundToPad(data.path, data.filename);
                    } else {
                        console.error('[DrumPad] Upload failed');
                    }
                } catch (err) {
                    console.error('[DrumPad] Upload error:', err);
                } finally {
                    cleanup();
                }
            };

            // Handle cancel (no file selected)
            input.addEventListener('cancel', cleanup);

            // Append to body for browser compatibility, then trigger
            document.body.appendChild(input);
            input.click();
        };

        nodeType.prototype.drawSoundPicker = function (ctx) {
            if (!this.showSoundPicker) return;

            const w = this.size[0];
            const h = this.size[1];

            // 1. DIM (Backdrop)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.fillRect(0, 0, w, h);

            // Modal dimensions
            const modalW = 400;
            const modalH = 480;
            const modalX = (w - modalW) / 2;
            const modalY = (h - modalH) / 2;

            // 2. MAIN BODY (Modern Clean Matte)
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 40;
            ctx.shadowOffsetY = 10;

            ctx.fillStyle = '#141414'; // Deep matte black/grey
            ctx.beginPath();
            ctx.roundRect(modalX, modalY, modalW, modalH, 8);
            ctx.fill();
            ctx.restore();

            // Border (Subtle)
            ctx.strokeStyle = '#333';
            ctx.lineWidth = 1;
            ctx.stroke();

            // 3. HEADER area
            // Top Bar Background
            ctx.fillStyle = '#1a1a1a';
            ctx.beginPath();
            ctx.roundRect(modalX, modalY, modalW, 48, [8, 8, 0, 0]);
            ctx.fill();

            // Separator Line
            ctx.strokeStyle = '#2a2a2a';
            ctx.beginPath();
            ctx.moveTo(modalX, modalY + 48);
            ctx.lineTo(modalX + modalW, modalY + 48);
            ctx.stroke();

            const selPad = this.selectedPads.size > 0 ? [...this.selectedPads][0] : 0;
            const padColor = PAD_COLORS[selPad % 16];

            // Title
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.fillStyle = '#eee';
            ctx.textAlign = 'left';
            ctx.fillText("SOUND LIBRARY", modalX + 20, modalY + 29);

            // Pad Indicator (Right aligned)
            // Color Dot
            ctx.fillStyle = padColor;
            ctx.beginPath();
            ctx.arc(modalX + modalW - 60, modalY + 24, 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = '11px system-ui, sans-serif';
            ctx.fillStyle = '#888';
            ctx.textAlign = 'right';
            ctx.fillText(`PAD ${selPad + 1}`, modalX + modalW - 20, modalY + 28);

            // 4. CONTENT - UPLOAD SECTION
            const contentY = modalY + 68; // Start content below header
            const margin = 20;
            const btnW = modalW - margin * 2;
            const btnX = modalX + margin;

            const uploadH = 36;
            const fileHover = this.pickerHover === 'file';

            // Upload Button (Dashed Border / Modern)
            ctx.save();
            if (fileHover) {
                ctx.fillStyle = '#222';
                ctx.strokeStyle = '#666';
            } else {
                ctx.fillStyle = '#181818';
                ctx.strokeStyle = '#333';
            }

            ctx.setLineDash([4, 4]); // Dashed look
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(btnX, contentY, btnW, uploadH, 6);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]); // Reset
            ctx.restore();

            // Icon + Text
            ctx.font = '11px system-ui, sans-serif';
            ctx.fillStyle = fileHover ? '#fff' : '#888';
            ctx.textAlign = 'center';
            ctx.fillText("+  IMPORT FROM DISK", modalX + modalW / 2, contentY + 22);


            // 5. LIST HEADER / BREADCRUMB
            const listHeaderY = contentY + uploadH + 25;

            // "LIBRARY" label
            ctx.font = 'bold 10px system-ui, sans-serif';
            ctx.fillStyle = '#444';
            ctx.textAlign = 'left';
            ctx.fillText("BROWSE", btnX, listHeaderY);

            // 6. LIST ITEMS
            const startY = listHeaderY + 12;
            const itemH = 32;
            const maxItems = 9;

            if (!this.pickerCategory) {
                // === CATEGORY VIEW ===
                const categories = Object.keys(this.soundLibrary || {});

                if (categories.length === 0) {
                    // Empty State
                    ctx.textAlign = 'center';
                    ctx.fillStyle = '#555';
                    ctx.font = 'italic 12px system-ui, sans-serif';
                    ctx.fillText("No sounds found in library.", modalX + modalW / 2, startY + 60);
                } else {
                    categories.slice(0, maxItems).forEach((cat, i) => {
                        const y = startY + i * itemH;
                        const hover = this.pickerHover === `cat_${i}`;

                        // Interaction
                        if (hover) {
                            ctx.fillStyle = '#222';
                            ctx.beginPath();
                            ctx.roundRect(btnX, y, btnW, itemH, 4);
                            ctx.fill();
                        }

                        // IconFolder
                        ctx.fillStyle = hover ? '#ddd' : '#666';
                        ctx.textAlign = 'left';
                        ctx.font = '12px system-ui, sans-serif';
                        ctx.fillText("📁", btnX + 10, y + 20);

                        // Name
                        ctx.fillStyle = hover ? '#fff' : '#aaa';
                        ctx.fillText(cat, btnX + 32, y + 20);

                        // Arrow
                        ctx.textAlign = 'right';
                        ctx.fillStyle = '#444';
                        ctx.font = '10px system-ui, sans-serif';
                        ctx.fillText("›", btnX + btnW - 10, y + 20);
                    });
                }

            } else {
                // === SOUNDS VIEW ===
                // Back Button (Before list)
                const backHover = this.pickerHover === 'back';
                const backY = listHeaderY - 14;

                // Draw over the "BROWSE" label for this view to save space or just place near it
                // Actually let's use the BROWSE area for breadcrumbs
                ctx.fillStyle = '#141414'; // erase "BROWSE"
                ctx.fillRect(btnX, listHeaderY - 10, 100, 14);

                ctx.font = 'bold 11px system-ui, sans-serif';
                ctx.textAlign = 'left';

                // Clicking "back" area
                ctx.fillStyle = backHover ? '#fff' : '#888';
                ctx.fillText(`‹  ${this.pickerCategory.toUpperCase()}`, btnX, listHeaderY);

                const sounds = this.soundLibrary[this.pickerCategory] || [];
                const visibleSounds = sounds.slice(this.pickerScroll, this.pickerScroll + (maxItems - 1));

                const soundListStartY = startY;

                visibleSounds.forEach((sound, i) => {
                    const y = soundListStartY + i * itemH;
                    const hover = this.pickerHover === `sound_${i}`;
                    const isSelected = this.pickerSelectedSound && this.pickerSelectedSound.path === sound.path;

                    // Row Background
                    if (isSelected) {
                        ctx.fillStyle = '#1a1a1a';
                        ctx.strokeStyle = '#333';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.roundRect(btnX, y, btnW, itemH - 2, 4);
                        ctx.stroke();
                        // ctx.fill(); 
                    } else if (hover) {
                        ctx.fillStyle = '#1d1d1d';
                        ctx.beginPath();
                        ctx.roundRect(btnX, y, btnW, itemH - 2, 4);
                        ctx.fill();
                    }

                    // Playing Indicator / Icon
                    ctx.textAlign = 'left';
                    if (isSelected) {
                        ctx.fillStyle = '#ff9900';
                        ctx.font = '12px system-ui, sans-serif';
                        ctx.fillText("▶", btnX + 10, y + 20);
                    } else {
                        ctx.fillStyle = '#444';
                        ctx.font = '12px system-ui, sans-serif';
                        ctx.fillText("♪", btnX + 10, y + 20);
                    }

                    // Name
                    ctx.fillStyle = isSelected ? '#ff9900' : (hover ? '#eee' : '#aaa');
                    ctx.font = isSelected ? 'bold 11px system-ui, sans-serif' : '11px system-ui, sans-serif';

                    let displayName = sound.name.replace(/\.[^/.]+$/, "");
                    if (displayName.length > 32) displayName = displayName.substring(0, 30) + "...";
                    ctx.fillText(displayName, btnX + 30, y + 20);

                    // Assign Hint (Right)
                    if (isSelected) {
                        ctx.textAlign = 'right';
                        ctx.font = '10px system-ui, sans-serif';
                        ctx.fillStyle = '#666';
                        ctx.fillText("ASSIGN", btnX + btnW - 10, y + 20);
                    }
                });

                // Scroll Controls
                const infoY = soundListStartY + (maxItems - 1) * itemH + 20;

                if (sounds.length > maxItems - 1) {
                    const end = Math.min(this.pickerScroll + maxItems - 1, sounds.length);

                    ctx.fillStyle = '#444';
                    ctx.textAlign = 'center';
                    ctx.font = '10px system-ui, sans-serif';
                    ctx.fillText(`${this.pickerScroll + 1} - ${end}  of  ${sounds.length}`, modalX + modalW / 2, infoY);

                    // Arrows
                    const canScrollUp = this.pickerScroll > 0;
                    const canScrollDown = end < sounds.length;

                    ctx.font = '14px system-ui, sans-serif';
                    // Up
                    ctx.fillStyle = canScrollUp ? (this.pickerHover === 'scroll_up' ? '#fff' : '#888') : '#222';
                    ctx.fillText("▲", modalX + modalW / 2 - 50, infoY + 1);

                    // Down
                    ctx.fillStyle = canScrollDown ? (this.pickerHover === 'scroll_down' ? '#fff' : '#888') : '#222';
                    ctx.fillText("▼", modalX + modalW / 2 + 50, infoY + 1);
                }
            }

            // Close Button (Top Right, simple)
            const closeHover = this.pickerHover === 'close';
            ctx.fillStyle = closeHover ? '#fff' : '#555';
            ctx.font = '20px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText("×", modalX + modalW - 20, modalY + 30);
        };

        nodeType.prototype.getPickerHit = function (x, y) {
            if (!this.showSoundPicker) return null;

            const w = this.size[0];
            const h = this.size[1];
            const modalW = 400;
            const modalH = 480;
            const modalX = (w - modalW) / 2;
            const modalY = (h - modalH) / 2;

            // Layout constants from drawSoundPicker
            const margin = 20;
            const btnX = modalX + margin;
            const btnW = modalW - margin * 2;
            const headerH = 48;
            const contentY = modalY + 68;
            const uploadH = 36;
            const listHeaderY = contentY + uploadH + 25;
            const startY = listHeaderY + 12;
            const itemH = 32;
            const maxItems = 9;

            // Close button (Top Right)
            if (x >= modalX + modalW - 40 && x <= modalX + modalW - 10 && y >= modalY + 10 && y <= modalY + 40) {
                return 'close';
            }

            // Upload button
            if (x >= btnX && x <= btnX + btnW && y >= contentY && y <= contentY + uploadH) {
                return 'file';
            }

            // Category or Sound List
            if (!this.pickerCategory) {
                // CATEGORY LIST
                const categories = Object.keys(this.soundLibrary || {});
                const visibleCount = Math.min(maxItems, categories.length);

                for (let i = 0; i < visibleCount; i++) {
                    const itemY = startY + i * itemH;
                    if (x >= btnX && x <= btnX + btnW && y >= itemY && y <= itemY + itemH) {
                        return `cat_${i}`;
                    }
                }
            } else {
                // SOUND LIST
                // Back button area (the breadcrumb header)
                // It was drawn at listHeaderY - 14 roughly
                if (x >= btnX && x <= btnX + btnW && y >= listHeaderY - 14 && y <= listHeaderY + 10) {
                    return 'back';
                }

                // Sounds
                const sounds = this.soundLibrary[this.pickerCategory] || [];
                const visibleCount = Math.min(maxItems - 1, sounds.length - this.pickerScroll);
                const soundListStartY = startY;

                for (let i = 0; i < visibleCount; i++) {
                    const itemY = soundListStartY + i * itemH;
                    if (x >= btnX && x <= btnX + btnW && y >= itemY && y <= itemY + itemH) {
                        return `sound_${i}`; // i is offset by scroll in handlePickerClick
                    }
                }

                // Scroll Controls (Bottom Area)
                // Aligned with drawSoundPicker logic
                const infoY = soundListStartY + (maxItems - 1) * itemH + 20;

                // Hit box around the arrows text roughly
                if (y >= infoY - 15 && y <= infoY + 15) {
                    if (x >= modalX + modalW / 2 - 60 && x <= modalX + modalW / 2 - 30) return 'scroll_up';
                    if (x >= modalX + modalW / 2 + 30 && x <= modalX + modalW / 2 + 60) return 'scroll_down';
                }
            }

            // Click outside modal = close
            if (x < modalX || x > modalX + modalW || y < modalY || y > modalY + modalH) {
                return 'outside';
            }

            return null;
        };

        nodeType.prototype.handlePickerClick = function (hit) {
            if (!hit) return false;

            if (hit === 'close' || hit === 'outside') {
                this.closeSoundPicker();
                return true;
            }

            if (hit === 'file') {
                this.openFilePicker();
                return true;
            }

            if (hit === 'back') {
                this.pickerCategory = null;
                this.pickerScroll = 0;
                this.setDirtyCanvas(true);
                return true;
            }

            if (hit === 'scroll_up') {
                this.handlePickerScroll(-1);
                return true;
            }

            if (hit === 'scroll_down') {
                this.handlePickerScroll(1);
                return true;
            }

            if (hit.startsWith('cat_')) {
                const idx = parseInt(hit.split('_')[1], 10);
                if (isNaN(idx)) return false;
                const categories = Object.keys(this.soundLibrary || {});
                if (idx < 0 || idx >= categories.length) return false;
                this.pickerCategory = categories[idx];
                this.pickerScroll = 0;
                this.setDirtyCanvas(true);
                return true;
            }

            if (hit.startsWith('sound_')) {
                const parsedIdx = parseInt(hit.split('_')[1], 10);
                if (isNaN(parsedIdx)) return false;
                const idx = parsedIdx + this.pickerScroll;
                const sounds = this.soundLibrary[this.pickerCategory] || [];
                if (idx < 0 || idx >= sounds.length || !sounds[idx]) return false;
                if (sounds[idx]) {
                    const sound = sounds[idx];
                    // Two-click behavior: First click = preview, second click = assign
                    if (this.pickerSelectedSound && this.pickerSelectedSound.path === sound.path) {
                        // Already selected - assign it
                        this.assignSoundToPad(sound.path, sound.name);
                    } else {
                        // First click - just preview
                        this.previewSound(sound.path, sound.name);
                    }
                }
                return true;
            }

            return false;
        };

        nodeType.prototype.handlePickerScroll = function (delta) {
            if (!this.showSoundPicker || !this.pickerCategory) return;

            const sounds = this.soundLibrary[this.pickerCategory] || [];
            // "visible slots" = maxItems - 1 (back button) -> 8 slots
            // Max scroll index = Total - Slots
            const maxScroll = Math.max(0, sounds.length - 8);

            this.pickerScroll = Math.max(0, Math.min(maxScroll, this.pickerScroll + delta));
            this.setDirtyCanvas(true);
        };

        // ============================
        // PROJECT SAVE / LOAD
        // ============================
        nodeType.prototype.saveProject = function () {
            const data = {
                version: "1.0",
                kit: this.kit,
                bpm: this.bpm,
                swing: this.swing,
                stepCount: this.stepCount,
                gridSize: this.gridSize,
                sequence: this.sequence,
                padVolumes: this.padVolumes,
                masterVol: this.masterVol,
                loadedKitData: this.loadedKitData
            };

            // Format nice filename with date
            const date = new Date().toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-');
            const filename = `Beat_${data.kit}_${date}.json`;

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
            URL.revokeObjectURL(url);
        };

        nodeType.prototype.loadProject = function () {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json';
            input.onchange = (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = (ev) => {
                    try {
                        const data = JSON.parse(ev.target.result);

                        // Apply State
                        if (data.kit) this.kit = data.kit;
                        if (data.bpm) this.bpm = data.bpm;
                        if (data.swing !== undefined) this.swing = data.swing;
                        if (data.stepCount) this.stepCount = data.stepCount;
                        if (data.gridSize) this.gridSize = data.gridSize;
                        if (data.sequence) this.sequence = data.sequence;

                        // Ensure padVolumes is always a 64-length array
                        if (data.padVolumes) {
                            if (Array.isArray(data.padVolumes)) {
                                this.padVolumes = data.padVolumes;
                                if (this.padVolumes.length < 64) {
                                    this.padVolumes = [...this.padVolumes, ...new Array(64 - this.padVolumes.length).fill(0.8)];
                                }
                            } else if (typeof data.padVolumes === 'object') {
                                this.padVolumes = new Array(64).fill(0.8);
                                Object.keys(data.padVolumes).forEach(k => {
                                    const idx = parseInt(k);
                                    if (!isNaN(idx) && idx >= 0 && idx < 64) {
                                        this.padVolumes[idx] = data.padVolumes[k];
                                    }
                                });
                            }
                        }

                        if (data.masterVol !== undefined) this.masterVol = data.masterVol;

                        // Reload Kit to ensure audio buffers are loaded
                        const p = this.loadKit(this.kit);
                        const applyCustom = () => {
                            if (data.loadedKitData) {
                                this.loadedKitData = { ...this.loadedKitData, ...data.loadedKitData };
                            }
                            this.setDirtyCanvas(true);
                        };

                        if (p && p.then) {
                            p.then(applyCustom);
                        } else {
                            applyCustom();
                        }

                    } catch (err) {
                        console.error("[DrumPad] Invalid project file", err);
                        alert("Error loading project: " + err.message);
                    }
                };
                reader.readAsText(file);
            };
            input.click();
        };

    }
});
