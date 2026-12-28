import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { ErrorState } from './components/shared';
import { tryReloadForChunkError } from './utils/lazyWithRetry';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { NotificationProvider } from './context/NotificationContext';
import App from './App';
import './index.css';

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  tryReloadForChunkError();
});

// Các đường dẫn vẫn khai báo trong App; dùng data router để trang soạn hỏi lại được khi rời trang lúc chưa lưu (useBlocker).
const router = createBrowserRouter([{
  path: '*',
  element: (
    <AuthProvider>
      <ToastProvider>
        <NotificationProvider>
          <App />
        </NotificationProvider>
      </ToastProvider>
    </AuthProvider>
  ),
  errorElement: <ErrorState title="Trang gặp lỗi" description="Vui lòng tải lại trang để tiếp tục." onRetry={() => window.location.reload()} />,
}]);

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
