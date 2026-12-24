import './googleAuthClient';
import {GoogleTeacherCallback} from '../src/presentation/components/GoogleTeacherCallback';
import { createRoot } from 'react-dom/client';
import { Studio } from './Studio';
import { StudioErrorBoundary } from './StudioErrorBoundary';
import { APP_ORIGIN } from './studioHandoff';
import { BrowserRouter } from 'react-router-dom';
import { setHeaderCheckLinkBase } from '../src/presentation/components/HeaderUtilities';
import { BackgroundMusicProvider } from '../src/application/BackgroundMusicContext';
import { ThemeProvider } from '../src/application/ThemeContext';
import '../src/presentation/ui.css';
import '../src/presentation/ApplicationPalette.css';
// 화면·소리 확인 화면은 학생 앱에만 있으니 그쪽 주소로 연다.
setHeaderCheckLinkBase(APP_ORIGIN);
createRoot(document.getElementById('root')!).render(<ThemeProvider><StudioErrorBoundary><BrowserRouter><BackgroundMusicProvider>{location.pathname==='/google-callback'?<main className="teacher-ai studio-tools-scope studio-callback"><GoogleTeacherCallback endpoint="studio"/></main>:<Studio/>}</BackgroundMusicProvider></BrowserRouter></StudioErrorBoundary></ThemeProvider>);
