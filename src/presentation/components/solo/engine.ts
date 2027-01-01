import type {SayOptions} from '../../../application/speechAnnouncer';
import type {SoloGame,SoloOutcome} from '../../../domain/solo/types';

/** 놀이 하나하나(진행 화면)가 받는 것. 시작·멈춤·결과 화면은 SoloPlay가 맡는다. */
export interface SoloEngineProps {
 game:SoloGame;paused:boolean;/** 움직임 줄이기. */still:boolean;
 say:(text:string,opts?:SayOptions)=>boolean;
 finish:(outcome:SoloOutcome)=>void;
}
