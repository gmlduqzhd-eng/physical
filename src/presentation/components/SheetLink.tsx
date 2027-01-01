import type {ReactNode} from 'react';
import {Link,useLocation} from 'react-router-dom';

/** 활동지·인쇄물로 가는 링크. 인쇄한 뒤 '뒤로'를 누르면 보던 화면으로 돌아온다. */
export function SheetLink({id,className,children}:{id:string;className?:string;children:ReactNode}){
 const {pathname,search}=useLocation();
 return <Link className={className} to={`/print?${new URLSearchParams({set:id,returnTo:pathname+search})}`}>{children}</Link>;
}
