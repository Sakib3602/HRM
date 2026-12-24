import { FiCheck } from 'react-icons/fi';
import { Avatar, JobTag } from './ui';

// Sample data for the landing and login pages only
const checks = ['PPE', 'Vehicle', 'Tools and equipment', 'Work area safe and clear', 'First aid kit on hand'];
const crew = [
  { name: 'Rafi Hasan', site: 'Banani', job: 'JB-2541' },
  { name: 'Nadia Karim', site: 'Dhanmondi', job: 'JB-2548' },
  { name: 'Tanvir Alam', site: 'Tejgaon', job: null },
];

const SheetPreview = () => (
  <div aria-hidden className="grid items-start gap-4 text-left select-none sm:grid-cols-[1.15fr_1fr] sm:gap-0">
    <div className="card relative z-10 overflow-hidden shadow-float">
      {/* clipboard clip */}
      <div className="flex justify-center border-b border-line bg-raised pt-3 pb-3">
        <span className="h-2 w-20 bg-ink-3" />
      </div>
      <div className="p-6">
        <div className="flex items-center justify-between gap-4">
          <p className="text-base font-medium text-ink">Daily checklist</p>
          <JobTag>JB-2541</JobTag>
        </div>
        <p className="mt-1 text-ink-2">14 Kemal Ataturk Ave, Banani</p>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {checks.map((c) => (
            <li key={c} className="flex h-11 items-center gap-3 text-ink">
              <span className="flex size-5 items-center justify-center bg-accent text-on-accent">
                <FiCheck size={14} strokeWidth={3} />
              </span>
              {c}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex items-center justify-between text-[13px]">
          <span className="text-ink-2">Rafi Hasan</span>
          <span className="font-mono text-ink-3">08:05</span>
        </div>
      </div>
    </div>

    <div className="card overflow-hidden sm:mt-16 sm:border-l-0">
      <p className="border-b border-line px-5 py-4 font-medium text-ink">What HR sees</p>
      <ul className="divide-y divide-line">
        {crew.map((p) => (
          <li key={p.name} className="flex h-16 items-center gap-3 px-5">
            <Avatar name={p.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-ink">{p.name}</p>
              <p className="text-xs text-ink-3">{p.site}</p>
            </div>
            {p.job ? <JobTag>{p.job}</JobTag> : <span className="text-[13px] whitespace-nowrap text-bad">No checklist</span>}
          </li>
        ))}
      </ul>
    </div>
  </div>
);

export default SheetPreview;
