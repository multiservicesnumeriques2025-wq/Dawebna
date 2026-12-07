export function DawebnaLogo({
  size = 'md',
  brandName = 'Dawebna',
}: {
  size?: 'sm' | 'md' | 'lg';
  brandName?: string;
}) {
  const iconDim = size === 'lg' ? 'w-10 h-10' : size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textSize = size === 'lg' ? 'text-4xl' : size === 'sm' ? 'text-xl' : 'text-2xl';
  const isDefaultBrand = brandName === 'Dawebna';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        <rect x="2" y="2" width="36" height="36" rx="10" className="fill-[#111315] dark:fill-white" />
        <path
          d="M12 13.5C12 11.8431 13.3431 10.5 15 10.5H20.5C25.1944 10.5 29 14.3056 29 19V21C29 25.6944 25.1944 29.5 20.5 29.5H15C13.3431 29.5 12 28.1569 12 26.5V13.5Z"
          stroke="#16A34A"
          strokeWidth="3.2"
        />
        <circle cx="20.5" cy="20" r="4" fill="#DC2626" />
      </svg>
      <span
        style={{ fontFamily: "'Outfit', 'Cairo', sans-serif" }}
        className={`${textSize} font-extrabold tracking-tight text-[#111315] dark:text-white`}
      >
        {isDefaultBrand ? (
          <>
            Daweb<span className="text-[#16A34A]">na</span>
          </>
        ) : (
          brandName
        )}
      </span>
    </span>
  );
}
