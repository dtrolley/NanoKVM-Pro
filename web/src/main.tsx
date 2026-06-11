import React, { Suspense } from 'react';
import { ConfigProvider, Spin, theme } from 'antd';
import ReactDOM from 'react-dom/client';
import { ErrorBoundary } from 'react-error-boundary';
import { HelmetProvider } from 'react-helmet-async';
import { RouterProvider } from 'react-router-dom';

import { MainError } from './components/main-error.tsx';
import { router } from './router';

import './i18n';
import './assets/styles/index.css';

import * as storage from './lib/localstorage.ts';

const renderApp = () => {
  const themeConfig = {
    algorithm: theme.darkAlgorithm,
    components: {
      Collapse: {
        headerPadding: 0,
        contentPadding: 0
      },
      Message: {
        zIndexPopup: 0
      }
    }
  };

  return ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <Suspense
        fallback={
          <div className="flex h-screen w-screen items-center justify-center">
            <Spin size="large" />
          </div>
        }
      >
        <ErrorBoundary FallbackComponent={MainError}>
          <HelmetProvider>
            <ConfigProvider theme={themeConfig}>
              <RouterProvider router={router} />
            </ConfigProvider>
          </HelmetProvider>
        </ErrorBoundary>
      </Suspense>
    </React.StrictMode>
  );
};

if (import.meta.env.MODE === 'mocked') {
  // Standalone UI demo against a mocked backend: there is no WebRTC/WS backend,
  // so force the MJPEG screen (which the handlers serve a placeholder for) and
  // start MSW before the first render so initial requests are intercepted.
  storage.setVideoMode('mjpeg');
  const { worker } = await import('./mocks/browser');
  await worker.start({ onUnhandledRequest: 'bypass' });
}

renderApp();
