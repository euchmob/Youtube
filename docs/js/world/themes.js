// Six dimensions: light, sky, paint colours and which decorations grow where.
export const THEMES = [
  { // Mushroom Meadow
    key: 'meadow', id: 0, sun: [0.5, 1.0, 0.45], sunCol: '#fffaf0', shade: '#8a86cc', sky: '#d4ecff', ground: '#b9cf8a', rim: '#fff2d0', ink: '#2b1a3d', fog: '#a9d8ff', fogRange: [60, 120, -1.6, -8], clouds: 0.15, vig: 0.5, vigCol: '#4a3a78', bloom: 0.9, sat: 1.1,
    top: '#2f8df0', mid: '#a4dcff', bot: '#5fb2f5', c1: '#d3e9ff', c2: '#ffffff', c3: '#ffffff', wind: 1,
    g1: '#8edb52', g2: '#74c847', g3: '#a9e96a', road: '#eac48a', road2: '#d9ac6c', edge: '#a9743f', lip: '#6cc443', dirt: '#b5794a', dirt2: '#8f5a3a', rock: '#8d7fa8', rock2: '#5f5488', accent: '#ff5a5f', portal: null,
  },
  { // Candy Kingdom
    key: 'candy', id: 1, sun: [-0.45, 1.0, 0.5], sunCol: '#fff6ef', shade: '#b07ac4', sky: '#ffe6f6', ground: '#ffb8c9', rim: '#fff0f8', ink: '#4a1a45', fog: '#ffc4e2', fogRange: [60, 120, -1.6, -8], clouds: 0.08, vig: 0.5, vigCol: '#8a3a78', bloom: 0.9, sat: 1.08,
    top: '#ff8ccb', mid: '#ffe0f0', bot: '#ff9fd0', c1: '#ff9ccd', c2: '#fff0fa', c3: '#fff3b8', wind: 0.6,
    g1: '#ffb9dc', g2: '#ffa3d0', g3: '#ffd3ea', road: '#efbf78', road2: '#d99c50', edge: '#7a4426', lip: '#fff1fa', dirt: '#f3c987', dirt2: '#dba15c', rock: '#8a4c2c', rock2: '#5c2f1c', accent: '#5ad8ff', portal: [1, 0.55, 0.85, 0.35],
  },
  { // Frozen Fjord
    key: 'frost', id: 2, sun: [0.45, 1.0, 0.5], sunCol: '#f4f8ff', shade: '#6d84d0', sky: '#c4dcff', ground: '#c9dcff', rim: '#d5f2ff', ink: '#1a2350', fog: '#4f7fc4', fogRange: [60, 120, -1.6, -8.5], clouds: 0.08, vig: 0.6, vigCol: '#2a3a88', bloom: 1.0, sat: 1.08,
    top: '#0f1c5a', mid: '#4a82cc', bot: '#1b3f86', c1: '#3affb0', c2: '#d5ecff', c3: '#a86bff', wind: 0.7,
    g1: '#dcebfb', g2: '#c6dbf5', g3: '#ecf5ff', road: '#8cc6f2', road2: '#6fb0e6', edge: '#4c82c8', lip: '#ffffff', dirt: '#a8d2f5', dirt2: '#74aee6', rock: '#5a82c8', rock2: '#38549a', accent: '#ff5a5f', portal: [0.45, 0.8, 1, 0.5],
  },
  { // Haunted Hollow
    key: 'haunt', id: 3, sun: [-0.5, 1.0, 0.35], sunCol: '#dfe0ff', shade: '#5e4ea8', sky: '#a996f0', ground: '#7a9a8a', rim: '#cbb8ff', ink: '#160d2b', fog: '#4a3a86', fogRange: [60, 120, -1.2, -7], clouds: 0.12, vig: 0.72, vigCol: '#241850', bloom: 1.1, sat: 1.1,
    top: '#160f38', mid: '#5b3f96', bot: '#241848', c1: '#6a4fb0', c2: '#b4a0ff', c3: '#ffffff', sunD: [0.12, 0.3, -1], wind: 0.9,
    g1: '#7fa368', g2: '#6a8f62', g3: '#94b873', road: '#a597bb', road2: '#8b7da6', edge: '#4d4068', lip: '#5f8a58', dirt: '#6d5478', dirt2: '#54406a', rock: '#55477a', rock2: '#362c58', accent: '#ff9a2e', portal: [0.45, 1, 0.55, 0.55],
  },
  { // Lava Forge
    key: 'lava', id: 4, sun: [0.4, 1.0, 0.5], sunCol: '#fff0dd', shade: '#a05a78', sky: '#ffbfa0', ground: '#ff7a3a', rim: '#ffcf8a', ink: '#2a0f1c', fog: '#c2401f', fogRange: [60, 120, -1.4, -7], clouds: 0.1, vig: 0.65, vigCol: '#5a1830', bloom: 1.15, sat: 1.1,
    top: '#2c0f24', mid: '#d2502a', bot: '#4a1420', c1: '#3a1620', c2: '#ff6a1e', c3: '#ffd84a', wind: 0.5,
    g1: '#8a5f78', g2: '#784f69', g3: '#a5788c', road: '#4a3850', road2: '#3a2b40', edge: '#2e1f30', lip: '#c96a4a', dirt: '#6a4c5a', dirt2: '#503744', rock: '#4a3340', rock2: '#2e1e2a', accent: '#ffb02e', portal: [1, 0.45, 0.15, 0.6], flow: '#ff7a1e',
  },
  { // The Internet
    key: 'net', id: 5, sun: [-0.4, 1.0, 0.5], sunCol: '#f6f0ff', shade: '#6a4cc8', sky: '#b49cff', ground: '#7a5af0', rim: '#8af0ff', ink: '#0d0626', fog: '#4a1d8f', fogRange: [60, 120, -1.4, -7], clouds: 0, vig: 0.65, vigCol: '#2a1470', bloom: 1.2, sat: 1.12,
    top: '#120a36', mid: '#8a2fc0', bot: '#170a40', c1: '#39e6ff', c2: '#ff3ea5', c3: '#ffe14a', sunD: [0, 0.22, -1], wind: 0,
    g1: '#5a48b8', g2: '#4c3ca6', g3: '#6c58cc', road: '#241c5c', road2: '#1a1448', edge: '#120c34', lip: '#6a58d0', dirt: '#41349a', dirt2: '#30267a', rock: '#281f68', rock2: '#191246', accent: '#39e6ff', portal: [0.2, 0.9, 1, 0.6], flow: '#39e6ff',
  },
];
