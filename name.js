// Every build gets a name of its own: a number that only goes up, and a word that is easy to say.
import process from "node:process";
const WORDS = "Mango Pebble Comet Clover Lantern Papaya Otter Maple Kite Saffron Pixel Cocoa Breeze Marble Tulip Ember Lychee Harbor Willow Rocket Honey Quartz Fern Bamboo Sunset Pepper Violet Koala Drift Amber Coral Jasmine Nimbus Plum Velvet Dune Cricket Olive Topaz Meadow".split(" ");
const n = Number(process.env.GITHUB_RUN_NUMBER) || 0;
export const VERSION = n ? `2.${n} ${WORDS[n % WORDS.length]}` : "Test build";
