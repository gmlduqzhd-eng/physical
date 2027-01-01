import type {ComponentType} from 'react';
import type {SoloEngineProps} from './engine';
import {RpsGame} from './RpsGame';
import {ReactGame} from './ReactGame';
import {TaleGame} from './TaleGame';
import {TenGame} from './TenGame';
import {TallyGame} from './TallyGame';
import {TowerGame} from './TowerGame';
import {LapGame} from './LapGame';
import {EchoGame} from './EchoGame';
import {SpotGame} from './SpotGame';
import {CodeGame} from './CodeGame';
import {MistakeGame} from './MistakeGame';
import {KeepGame} from './KeepGame';
import {ExploreGame} from './ExploreGame';
import {SlowGame} from './SlowGame';
import {BodyGame} from './BodyGame';
import {AddGame} from './AddGame';
import {NextGame} from './NextGame';
import {FrogGame} from './FrogGame';
import {InventGame} from './InventGame';
import {DanceGame} from './DanceGame';

/** 놀이마다 쓰는 진행 화면. */
export const SOLO_ENGINES:Readonly<Record<string,ComponentType<SoloEngineProps>>>={
 'solo-battle-rps':RpsGame,'solo-battle-feint':ReactGame,'solo-battle-dodge':ReactGame,'solo-tale-museum':TaleGame,
 'solo-record-ten':TenGame,'solo-record-sock':TallyGame,'solo-sound-echo':EchoGame,'solo-riddle-spot':SpotGame,'solo-riddle-code':CodeGame,
 'solo-tale-kitchen':TaleGame,'solo-tale-ship':TaleGame,'solo-tale-space':TaleGame,'solo-tale-egg':TaleGame,
 'solo-record-cups':TowerGame,'solo-record-eraser':LapGame,'solo-record-paper':TallyGame,
 'solo-battle-keeper':ReactGame,'solo-battle-mistake':MistakeGame,'solo-sound-keep':KeepGame,'solo-sound-explore':ExploreGame,'solo-sound-slow':SlowGame,'solo-sound-body':BodyGame,'solo-riddle-add':AddGame,'solo-riddle-next':NextGame,'solo-riddle-frog':FrogGame,'solo-make-move':InventGame,'solo-make-dance':DanceGame,
};
