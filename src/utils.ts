export const generateRandomColor = (): string => {
  const colors = [
    '#FF00FF', // Magenta
    '#00FFFF', // Cyan
    '#FFFF00', // Yellow
    '#FF8000', // Orange
    '#8000FF', // Purple
    '#00FF80', // Green
    '#FF0080', // Pink
    '#80FF00', // Lime
    '#0080FF', // Blue
    '#FF4000', // Red-Orange
  ];
  return colors[Math.floor(Math.random() * colors.length)];
};

export const generateId = (): string => {
  return Math.random().toString(36).slice(2, 11);
};