// Skybound Air 2.0 啟動入口
import './ui/styles.css';
import { Game } from './game/Game.ts';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

new Game(canvas, ui);
