export function formatFt(ft, unitSystem, dec = 1) {
  if (unitSystem === 'si') {
    return `${(ft * 0.3048).toFixed(dec)} m`;
  }
  return `${ft.toFixed(dec)} ft`;
}

export function formatIn(inches, unitSystem) {
  if (unitSystem === 'si') {
    return `${(inches * 25.4).toFixed(0)} mm`;
  }
  return `${inches.toFixed(0)} in`;
}

export function formatVel(fps, unitSystem) {
  if (unitSystem === 'si') {
    return `${(fps * 0.3048).toFixed(1)} m/s`;
  }
  return `${fps.toFixed(1)} ft/s`;
}

export function formatFlow(gpm, unitSystem) {
  if (unitSystem === 'si') {
    return `${(gpm * 0.06309).toFixed(0)} L/s`;
  }
  return `${gpm.toFixed(0)} gpm`;
}
