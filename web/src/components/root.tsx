import { Outlet } from 'react-router-dom';

export const Root = () => {
  return (
    <div className="h-[var(--app-height,100dvh)] w-screen">
      <Outlet />
    </div>
  );
};
