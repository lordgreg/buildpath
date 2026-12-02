import ErrorBoundary from './ui/ErrorBoundary.tsx';
import Wizard from './ui/Wizard.tsx';
import SiteFooter from './ui/SiteFooter.tsx';

export default function App() {
  return (
    <ErrorBoundary>
      <>
        <Wizard />
        <SiteFooter />
      </>
    </ErrorBoundary>
  );
}
