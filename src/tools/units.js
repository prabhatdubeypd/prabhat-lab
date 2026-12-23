// [name, factor to the base unit, words people type]
export const UNITS = {
  Length: [["Millimetre", 0.001, "mm millimeter millimeters millimetres"], ["Centimetre", 0.01, "cm centimeter centimeters centimetres cms"], ["Metre", 1, "m meter meters metres"], ["Kilometre", 1000, "km kilometer kilometers kilometres kms"], ["Inch", 0.0254, "in inch inches"], ["Foot", 0.3048, "ft foot feet"], ["Yard", 0.9144, "yd yard yards"], ["Mile", 1609.344, "mi mile miles"], ["Nautical mile", 1852, "nmi"]],
  Weight: [["Milligram", 1e-6, "mg milligram milligrams"], ["Gram", 0.001, "g gm gram grams gms"], ["Kilogram", 1, "kg kgs kilo kilos kilogram kilograms"], ["Quintal", 100, "quintal quintals"], ["Tonne", 1000, "t tonne tonnes"], ["Ounce", 0.028349523125, "oz ounce ounces"], ["Pound", 0.45359237, "lb lbs pound pounds"], ["Tola", 0.0116638038, "tola tolas"]],
  Heat: [["Celsius", 0, "c °c celsius"], ["Fahrenheit", 0, "f °f fahrenheit"], ["Kelvin", 0, "k kelvin"]],
  Area: [["Square foot", 0.09290304, "sqft ft² square_feet"], ["Square metre", 1, "sqm m² square_metres square_meters"], ["Square yard (gaj)", 0.83612736, "gaj square_yards"], ["Acre", 4046.8564224, "acre acres"], ["Hectare", 10000, "ha hectare hectares"], ["Square kilometre", 1e6, "km²"], ["Square mile", 2589988.110336, "sqmi"]],
  Volume: [["Millilitre", 0.001, "ml milliliter milliliters millilitres"], ["Litre", 1, "l liter liters litre litres"], ["Teaspoon (US)", 0.00492892159375, "tsp teaspoon teaspoons"], ["Tablespoon (US)", 0.01478676478125, "tbsp tablespoon tablespoons"], ["Cup (US)", 0.2365882365, "cup cups"], ["Gallon (US)", 3.785411784, "gal gallon gallons"], ["Gallon (UK)", 4.54609, ""], ["Cubic metre", 1000, "m³"]],
  Speed: [["Km per hour", 1 / 3.6, "kmh km/h kmph"], ["Metre per second", 1, "m/s mps"], ["Mile per hour", 0.44704, "mph"], ["Knot", 1852 / 3600, "knot knots"]],
  Time: [["Second", 1, "s sec secs second seconds"], ["Minute", 60, "min mins minute minutes"], ["Hour", 3600, "h hr hrs hour hours"], ["Day", 86400, "day days"], ["Week", 604800, "week weeks"], ["Year (365 days)", 31536000, "year years"]],
  Data: [["Bit", 0.125, "bit bits"], ["Byte", 1, "b byte bytes"], ["Kilobyte (1000)", 1e3, "kb kilobyte kilobytes"], ["Megabyte (1000)", 1e6, "mb megabyte megabytes"], ["Gigabyte (1000)", 1e9, "gb gigabyte gigabytes"], ["Terabyte (1000)", 1e12, "tb terabyte terabytes"], ["Kibibyte (1024)", 1024, "kib"], ["Mebibyte (1024)", 1048576, "mib"], ["Gibibyte (1024)", 1073741824, "gib"]],
  Energy: [["Joule", 1, "j joule joules"], ["Calorie", 4.184, "cal"], ["Kilocalorie", 4184, "kcal calories"], ["Kilowatt hour", 3.6e6, "kwh unit units"]],
  Pressure: [["Pascal", 1, "pa pascal"], ["Bar", 1e5, "bar"], ["PSI", 6894.757293168, "psi"], ["Atmosphere", 101325, "atm"], ["mmHg", 133.322387415, "mmhg"]],
};
export const UNIT_WORDS = Object.fromEntries(Object.entries(UNITS).flatMap(([kind, l]) => l.flatMap(([name, , words]) => words.split(" ").filter(Boolean).map((w) => [w.replace(/_/g, " "), `${kind}|${name}`]))));
export function convert(n, from, to) {
  const [ka, a] = from.split("|"), [kb, b] = to.split("|"); if (ka !== kb) return null;
  if (ka === "Heat") { const c = a === "Celsius" ? n : a === "Fahrenheit" ? (n - 32) / 1.8 : n - 273.15; return b === "Celsius" ? c : b === "Fahrenheit" ? c * 1.8 + 32 : c + 273.15; }
  const f = (x) => UNITS[ka].find((u) => u[0] === x)[1]; return (n * f(a)) / f(b);
}
