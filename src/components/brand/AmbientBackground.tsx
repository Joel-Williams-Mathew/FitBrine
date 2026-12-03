export function AmbientBackground() {
  const particles = Array.from({ length: 24 }, (_, index) => {
    const left = (index * 37 + 11) % 100;
    const top = (index * 61 + 7) % 100;
    const size = index % 5 === 0 ? 2 : 1;
    const delay = (index % 9) * 0.8;
    const duration = 7 + (index % 6) * 1.7;
    const cyan = index % 3 !== 0;
    return { left, top, size, delay, duration, cyan };
  });

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void" aria-hidden>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(15,23,42,0.55),transparent_55%)]" />
      <div className="absolute -left-[18%] -top-[22%] h-[56vw] w-[56vw] rounded-full bg-[#0B2A45]/40 blur-[130px]" />
      <div className="absolute -right-[14%] top-[2%] h-[46vw] w-[46vw] rounded-full bg-[#2E1065]/40 blur-[140px]" />
      <div className="absolute bottom-[-24%] left-[28%] h-[48vw] w-[48vw] rounded-full bg-[#082F49]/30 blur-[150px]" />
      <div className="grid-overlay absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan/30 to-transparent" />
      <div className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-violet/15 to-transparent" />
      {particles.map((particle, index) => (
        <span
          key={index}
          className="absolute rounded-full bg-cyan"
          style={{
            left: `${particle.left}%`,
            top: `${particle.top}%`,
            width: particle.size,
            height: particle.size,
            background: particle.cyan ? "#38BDF8" : "#A78BFA",
            opacity: 0.22,
            boxShadow: `0 0 ${particle.size * 6}px ${particle.cyan ? "#38BDF8" : "#7C3AED"}`,
            animation: `float ${particle.duration}s ease-in-out ${particle.delay}s infinite`,
          }}
        />
      ))}
      <div className="scanline absolute inset-x-0 top-0 h-32 opacity-30 motion-safe:animate-scan" />
    </div>
  );
}
