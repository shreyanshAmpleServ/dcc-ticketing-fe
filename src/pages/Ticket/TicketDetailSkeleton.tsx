import { useLayout } from 'context/LayoutSideBarContext';

const TicketDetailSkeleton = () => {
  const { sidebarCollapsed } = useLayout();
  return (
    <div className="space-y-5 pt-16">
      {/* Sticky Top Command Bar Skeleton */}
      <div
        className={`fixed top-[70px] left-0 right-0 ${sidebarCollapsed ? 'md:left-[76px]' : 'md:left-[228px]'} z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 transition-all duration-300`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 skeleton-shimmer rounded-lg shrink-0" />
            <div className="w-24 h-6 skeleton-shimmer rounded-md shrink-0" />
            <div className="w-64 h-5 skeleton-shimmer rounded hidden sm:block" />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-24 h-7 skeleton-shimmer rounded-full" />
            <div className="w-20 h-7 skeleton-shimmer rounded-full" />
            <div className="w-24 h-7 skeleton-shimmer rounded-full hidden md:block" />
            <div className="w-28 h-8 skeleton-shimmer rounded-lg hidden sm:block" />
            <div className="w-8 h-8 skeleton-shimmer rounded-lg" />
          </div>
        </div>
      </div>

      {/* Main 12-column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
        {/* Left Thread Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Original Request Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-20 h-5 skeleton-shimmer rounded-md" />
              <div className="w-16 h-5 skeleton-shimmer rounded-md" />
            </div>
            <div className="w-3/4 h-7 skeleton-shimmer rounded" />
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-9 h-9 skeleton-shimmer rounded-full shrink-0" />
              <div className="space-y-1.5">
                <div className="w-40 h-4 skeleton-shimmer rounded" />
                <div className="w-56 h-3 skeleton-shimmer rounded" />
              </div>
            </div>
            <div className="space-y-2.5 pt-1">
              <div className="w-full h-4 skeleton-shimmer rounded" />
              <div className="w-full h-4 skeleton-shimmer rounded" />
              <div className="w-5/6 h-4 skeleton-shimmer rounded" />
              <div className="w-2/3 h-4 skeleton-shimmer rounded" />
            </div>
          </div>

          {/* Conversation Timeline Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="w-40 h-5 skeleton-shimmer rounded" />
              <div className="flex gap-2">
                <div className="w-14 h-6 skeleton-shimmer rounded-md" />
                <div className="w-16 h-6 skeleton-shimmer rounded-md" />
                <div className="w-16 h-6 skeleton-shimmer rounded-md" />
              </div>
            </div>
            <div className="p-5 space-y-4">
              {[...Array(3)].map((_, index) => (
                <div key={index} className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 skeleton-shimmer rounded-full shrink-0" />
                    <div className="w-32 h-4 skeleton-shimmer rounded" />
                    <div className="w-16 h-5 skeleton-shimmer rounded-full" />
                  </div>
                  <div className="space-y-2">
                    <div className="w-full h-3.5 skeleton-shimmer rounded" />
                    <div className="w-4/5 h-3.5 skeleton-shimmer rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Composer Skeleton */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex gap-4 border-b border-slate-200 pb-3">
              <div className="w-28 h-6 skeleton-shimmer rounded" />
              <div className="w-28 h-6 skeleton-shimmer rounded" />
            </div>
            <div className="w-full h-36 skeleton-shimmer-soft rounded-xl border border-slate-200" />
            <div className="flex justify-between items-center">
              <div className="w-28 h-8 skeleton-shimmer rounded-lg" />
              <div className="w-32 h-9 skeleton-shimmer rounded-lg" />
            </div>
          </div>
        </div>

        {/* Right Inspector Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          {[...Array(4)].map((_, idx) => (
            <div key={idx} className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3">
              <div className="w-32 h-4 skeleton-shimmer rounded" />
              <div className="space-y-2.5">
                <div className="w-full h-8 skeleton-shimmer-soft rounded-lg" />
                <div className="w-4/5 h-5 skeleton-shimmer-soft rounded" />
                <div className="w-2/3 h-5 skeleton-shimmer-soft rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TicketDetailSkeleton;
