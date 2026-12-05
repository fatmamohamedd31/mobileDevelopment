const { palette } = require('./theme');
module.exports = {
  content: ['./App.tsx', './screens/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: { extend: { colors: palette } },
  plugins: [],
};
