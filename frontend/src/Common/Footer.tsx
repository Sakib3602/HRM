const Footer = () => (
  <footer className="border-t border-line">
    <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-[13px] text-ink-2 sm:flex-row sm:justify-between sm:px-6 lg:px-8">
      <p>&copy; {new Date().getFullYear()} Genesys HRM</p>
      <p>
        Made by{' '}
        <a href="https://www.genesysltd.com" className="text-ink underline underline-offset-2">
          Genesys
        </a>
      </p>
    </div>
  </footer>
);

export default Footer;
