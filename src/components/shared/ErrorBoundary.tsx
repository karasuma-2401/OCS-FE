import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './ErrorState';
import { isChunkLoadError } from '@/utils/lazyWithRetry';

export interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string | number;
  title?: ReactNode;
  description?: ReactNode;
  className?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: unknown;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('ErrorBoundary caught render error:', error, info);
  }

  private handleRetry = () => {
    if (isChunkLoadError(this.state.error)) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const isChunkError = isChunkLoadError(this.state.error);
      return (
        <ErrorState
          className={this.props.className}
          title={this.props.title ?? 'Trang gặp lỗi'}
          description={
            this.props.description ??
            (isChunkError
              ? 'Ứng dụng vừa có bản cập nhật mới hoặc kết nối bị gián đoạn. Vui lòng tải lại để tiếp tục.'
              : 'Không thể hiển thị nội dung này. Vui lòng thử lại.')
          }
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}

