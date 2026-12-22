import {createContext, type ReactNode} from 'react';
/**
 * 화면 묶음의 고르기 줄(예: 수업 전 확인의 기기·연결/소리/화면).
 * FlowShell은 이 값을 앱 머리글 바로 아래에 그린다 — 고르기 줄이 머리글보다 위에 붙지 않게.
 */
export const FlowSubnavContext=createContext<ReactNode>(null);
