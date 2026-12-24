import Footer from "./Common/Footer";
import Hero from "./Common/Hero";
import Navbar from "./Common/Navbar";

const App = () => {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <Hero />
      <Footer />
    </div>
  );
};

export default App;
