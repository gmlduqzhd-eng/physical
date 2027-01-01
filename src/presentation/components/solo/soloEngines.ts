import type {ComponentType} from 'react';
import type {SoloEngineProps} from './engine';
import {RpsGame} from './RpsGame';
import {ReactGame} from './ReactGame';
import {TaleGame} from './TaleGame';
import {TenGame} from './TenGame';
import {TallyGame} from './TallyGame';
import {EchoGame} from './EchoGame';
import {SpotGame} from './SpotGame';
import {CodeGame} from './CodeGame';

/** 놀이마다 쓰는 진행 화면. */
export const SOLO_ENGINES:Readonly<Record<string,ComponentType<SoloEngineProps>>>={
 'solo-battle-rps':RpsGame,'solo-battle-feint':ReactGame,'solo-battle-dodge':ReactGame,'solo-tale-museum':TaleGame,
 'solo-record-ten':TenGame,'solo-record-sock':TallyGame,'solo-sound-echo':EchoGame,'solo-riddle-spot':SpotGame,'solo-riddle-code':CodeGame,
};
