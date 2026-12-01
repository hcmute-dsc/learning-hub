/**
 * Look of the track page's main call to action, shared by EnrollButton (members) and
 * SignInToLearn (visitors, learning-hub#165). `.press` gives the click a small push-in.
 */
export const CTA_CLASS =
  'press group/enroll inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white shadow-md shadow-brand-600/25 hover:bg-brand-700';

export function CtaArrow() {
  return (
    <span
      aria-hidden
      className="transition-transform duration-200 group-hover/enroll:translate-x-1"
    >
      →
    </span>
  );
}
