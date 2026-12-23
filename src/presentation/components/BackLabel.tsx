import {shortScreenName} from '../../domain/glossary';

/** 머리글의 뒤로 가기 이름. 좁은 휴대폰에서는 짧은 이름만 보이고, 화면 읽기에는 늘 전체 이름이 읽힌다. */
export function BackLabel({ name }: { name: string }) {
  const short = shortScreenName(name);
  return short === name ? <span>{name}</span> : <span className="back-label"><span className="back-label-full">{name}</span><span className="back-label-short" aria-hidden="true">{short}</span></span>;
}
