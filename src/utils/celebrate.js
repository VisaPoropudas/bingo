import confetti from 'canvas-confetti';

const COLORS = ['#DAA520', '#FFD700', '#1E3A5F', '#FFFFFF', '#DC3545', '#28A745'];

// Konfettia koko ruudulle: tykit molemmista alakulmista ja sade ylhäältä
export const celebrateWin = () => {
  const base = {
    colors: COLORS,
    ticks: 300,
    zIndex: 10000, // Näyttötilan (9999) päälle
    disableForReducedMotion: true
  };

  confetti({ ...base, particleCount: 120, angle: 60, spread: 70, startVelocity: 65, origin: { x: 0, y: 0.9 } });
  confetti({ ...base, particleCount: 120, angle: 120, spread: 70, startVelocity: 65, origin: { x: 1, y: 0.9 } });
  confetti({ ...base, particleCount: 100, angle: 270, spread: 180, startVelocity: 25, origin: { x: 0.5, y: -0.1 } });
};
