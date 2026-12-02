/**
 * What the frames on "Bản đồ học" mean (learning-hub#187, #231). The relations between
 * topics are not drawn as lines any more: pointing at or opening a topic lights them up.
 */
export function RoadmapLegend({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="surface rounded-xl p-4 text-sm">
      <p className="font-medium">
        Bấm vào một ô để xem chi tiết: các chương, chủ đề cần học trước và nên học tiếp.
      </p>
      <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <div className="flex items-center gap-2">
          <dt>
            <span
              aria-hidden="true"
              className="block h-4 w-9 rounded border-2 border-dashed border-[var(--border)]"
            />
          </dt>
          <dd>Sắp có, CLB đang soạn</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt>
            <span
              aria-hidden="true"
              className="block rounded-full border border-brand-500 px-1.5 text-xs font-semibold text-brand-700 dark:text-brand-100"
            >
              Cần học trước
            </span>
          </dt>
          <dd>Quan hệ với ô bạn đang chọn</dd>
        </div>
        {signedIn && (
          <>
            <div className="flex items-center gap-2">
              <dt className="w-9 text-center font-semibold text-emerald-700 dark:text-emerald-300">
                ✓
              </dt>
              <dd>Bạn đã học xong</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="w-9 text-center font-semibold text-brand-600">◐</dt>
              <dd>Bạn đang học</dd>
            </div>
          </>
        )}
      </dl>
    </div>
  );
}
