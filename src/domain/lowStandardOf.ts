import {LOW_GRADE_STANDARDS,type LowGradeStandard} from '../data/lowGradeStandards';
import type {GameDef} from './gamesData';
import {LOW_PLAY_BY_ID} from './lowPlays';

/**
 * 즐거운 생활 기준 고르기. 놀이는 모두 [2즐01-01](놀이)과 이어지므로, 더 꼭 맞는 것이 있을 때만 다른 번호를 쓴다.
 * 묶음으로 정하고, 묶음과 다른 놀이만 따로 적는다.
 */
const LOW_PACK_CODE:Readonly<Record<string,string>>={animal:'[2즐01-02]',story:'[2즐04-02]',ball:'[2즐01-02]',street:'[2즐01-01]',learn:'[2즐01-02]',habit:'[2즐03-01]',season:'[2즐03-02]',calm:'[2즐01-02]',ring:'[2즐01-01]',sense:'[2즐01-02]'};
const LOW_CODE:Readonly<Record<string,string>>={
 'low-story-invent':'[2즐04-02]','low-sense-weight':'[2즐04-02]','low-sense-resthome':'[2즐03-01]','low-ring-typhoon':'[2즐03-02]','low-habit-crossing':'[2즐01-01]','low-habit-line':'[2즐01-01]','low-habit-stairs':'[2즐01-01]',
 'low-season-school':'[2즐01-01]','low-season-friend':'[2즐01-01]','low-season-cheer':'[2즐01-01]','low-season-sports':'[2즐01-01]',
 seed_sprout:'[2즐03-02]',weather_dance:'[2즐03-02]','phone-play-029':'[2즐04-03]',ganggangsullae:'[2즐02-02]',
 'heatwave-pm25-shield':'[2즐01-01]','safety-playground':'[2즐01-01]','safety-bike':'[2즐01-01]','safety-winter':'[2즐01-01]','safety-head-bump':'[2즐01-01]',
};
export function lowStandardOf(game:Pick<GameDef,'type'|'domain'>):LowGradeStandard{
 const pack=LOW_PLAY_BY_ID.get(game.type)?.pack,code=LOW_CODE[game.type]??(pack?LOW_PACK_CODE[pack]:undefined)??(game.domain==='표현'?'[2즐04-02]':'[2즐01-01]');
 return LOW_GRADE_STANDARDS.find(s=>s.code===code)!;
}
