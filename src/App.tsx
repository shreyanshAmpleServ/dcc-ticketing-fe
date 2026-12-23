import AppToaster from 'components/AppToaster';
import DesktopNotificationPrompt from 'components/DesktopNotificationPrompt';
import { MobileAndroidLoader } from 'components/Loader';
import ContextProvider from 'context';
import Routers from 'routes';
import 'react-quill/dist/quill.snow.css';
import 'quill-mention';

function App() {
  return (
    <ContextProvider>
      <div className="min-h-screen bg-[#f3f5fc] dark:bg-[#0b1024] text-slate-900 dark:text-slate-100 transition-colors duration-200">
        <Routers />
        <DesktopNotificationPrompt />
        <AppToaster />
        <MobileAndroidLoader />
      </div>
    </ContextProvider>
  );
}

export default App;
