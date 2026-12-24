/**
 * Conceptual Shoreline Riprap Scour (Isbash-inspired) & Dewatering Turbidity Model
 * (educational visualization only).
 *
 * Critical velocity for stone dislodgement:
 *   V_crit = C * sqrt(2 * g * (SG - 1) * D50_ft)
 * where C ≈ 0.86 (turbulent bank armor), g = 32.2 ft/s², SG = 2.65 (granite).
 */
export function evaluateScour(state) {
  const d50Ft = state.riprapD50In / 12;
  const g = 32.2;
  const sg = 2.65;

  // Slightly higher stability factor when non-woven geotextile prevents soil piping beneath stone
  const fabricFactor = state.filterFabric ? 1.0 : 0.82;
  const vCritFps = 0.86 * fabricFactor * Math.sqrt(2 * g * (sg - 1) * d50Ft);

  const scourRatio = state.flowVelFps / Math.max(0.5, vCritFps);
  const scourSeverity = scourRatio > 0.95 ? Math.min(1, (scourRatio - 0.95) / 0.55) : 0;
  const riprapStatus = scourRatio > 1.08 ? 'fail' : scourRatio > 0.88 ? 'warn' : 'ok';

  // Dewatering filter bag conceptual capacity ~1,200 gpm before seam rupture / bypass
  const bagCapGpm = 1200;
  const bagOverloaded = !state.filterBag || state.pumpRateGpm > bagCapGpm;
  const bagRatio = state.filterBag ? state.pumpRateGpm / bagCapGpm : 1.6;
  const bagStatus = !state.filterBag || bagRatio > 1.05 ? 'fail' : bagRatio > 0.82 ? 'warn' : 'ok';

  // Piping / undercutting risk when geotextile filter fabric is missing during high surge
  const pipingRisk = !state.filterFabric && (state.surgeElFt >= 4.0 || state.flowVelFps >= 6.0);

  // Combined turbidity plume intensity (0..1)
  const bagTurb = !state.filterBag ? 0.85 : Math.max(0, (bagRatio - 0.78) * 1.4);
  const scourTurb = scourSeverity * 0.65 + (pipingRisk ? 0.25 : 0);
  const turbidity = Math.min(1, Math.max(bagTurb, scourTurb));

  const overallStatus =
    riprapStatus === 'fail' || bagStatus === 'fail'
      ? 'fail'
      : riprapStatus === 'warn' || bagStatus === 'warn' || pipingRisk
        ? 'warn'
        : 'ok';

  return {
    vCritFps,
    scourRatio,
    scourSeverity,
    riprapStatus,
    bagCapGpm,
    bagOverloaded,
    bagStatus,
    pipingRisk,
    turbidity,
    overallStatus,
  };
}
