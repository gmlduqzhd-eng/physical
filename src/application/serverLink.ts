import {retryableLoad} from './lazyWithRetry';

/**
 * 수업방 연결 파일을 필요할 때만 받는다. 선생님 화면과 혼자 하기에서는 쓰지 않으므로, 활동 화면과 함께 받으면 그만큼 늦게 열린다.
 * 한 번 못 받은 파일은 브라우저가 실패를 기억하므로, 다시 부를 때는 주소를 바꿔 새로 받는다.
 */
const link=retryableLoad(()=>import('../data/supabase'),module=>module);
export function openServer(){link.prepareRetry();return link.load();}
