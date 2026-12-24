import { useContext } from 'react';
import { Link } from 'react-router';
import { FiArrowRight } from 'react-icons/fi';
import { AuthContext } from './AUTH/AuthProvider';
import { getDashboardRoute } from './route/roleRoutes';
import heroPhoto from '../assets/hero-site.webp';
import SheetPreview from './SheetPreview';

const Hero = () => {
  const { user, isAuthenticated } = useContext(AuthContext)!;

  return (
    <>
      <section className="on-dark relative isolate flex min-h-[640px] items-center overflow-hidden bg-[#141b0c] lg:min-h-[min(calc(100dvh-10rem),820px)]">
        <img src={heroPhoto} alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover object-[60%_40%]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#141b0c] from-10% via-[#141b0c]/80 via-45% to-[#141b0c]/20" />
        <div className="absolute inset-0 -z-10 bg-[#141b0c]/55 sm:hidden" />
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h1 className="max-w-[13ch] text-4xl leading-[1.05] font-medium tracking-[-0.02em] text-ink sm:text-6xl xl:text-7xl">
            Know which crews are ready before work starts
          </h1>
          <p className="mt-6 max-w-[30rem] text-lg leading-7 text-[#d5dbca]">
            Employees send a safety checklist and job report from site. HR sees who is in, who is not, and what needs attention.
          </p>
          <Link to={isAuthenticated ? getDashboardRoute(user?.role) : '/get-started'} className="btn btn-primary mt-8 h-12 px-6 text-base">
            {isAuthenticated ? 'Open dashboard' : 'Log in'} <FiArrowRight size={18} />
          </Link>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[4fr_7fr] lg:gap-16 lg:px-8 lg:py-24">
        <div>
          <h2 className="text-3xl leading-tight font-medium tracking-[-0.01em] text-ink">One checklist on site, one clear list for HR</h2>
          <p className="mt-4 text-base leading-7 text-ink-2">
            Each checklist gets its own job number. The job report uses the same number, so the morning check and the finished work stay together.
          </p>
        </div>
        <SheetPreview />
      </section>
    </>
  );
};

export default Hero;
