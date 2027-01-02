import {useMediaQuery} from './useMediaQuery';

/** 갈래를 접어 두는 좁은 화면(휴대폰 세로·가로). 넓은 화면에서는 늘 펴 둔다. screen이 없으면 작은 종이(A5)에 인쇄할 때도 접힌다. */
export const usePackFold=()=>useMediaQuery('screen and (max-width:620px),screen and (max-height:480px)');
