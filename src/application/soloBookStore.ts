import {readJsonStorage,removeStorage,writeStorage} from './browserStorage';
import {parseBook,type SoloBook} from '../domain/solo/book';

/** 움직임 도감(이 기기에만). '기기 정보 지우기'(physical_* 모두 지움)나 도감의 '모두 지우기'로 지운다. */
export const SOLO_BOOK_KEY='physical_solo_book_v1';
export const readBook=():SoloBook=>parseBook(readJsonStorage(SOLO_BOOK_KEY));
/** 지금 저장된 도감에 고친 것을 적는다(다른 탭에서 한 판도 잃지 않게 늘 새로 읽는다). */
export function changeBook(change:(book:SoloBook)=>SoloBook):SoloBook{
 const book=change(readBook());writeStorage(SOLO_BOOK_KEY,JSON.stringify(book));return book;
}
export const clearBook=()=>removeStorage(SOLO_BOOK_KEY);
