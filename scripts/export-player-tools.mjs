import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";

const SOURCE = new URL(
	"../static/local-assets/Player_Aseprite_Files/Player_Main_All.aseprite",
	import.meta.url,
);
const OUTPUT = new URL(
	"../static/local-assets/Cute_Fantasy/Player/Tools/",
	import.meta.url,
);

const CRC_TABLE = Array.from({ length: 256 }, (_, i) => {
	let value = i;
	for (let bit = 0; bit < 8; bit += 1) {
		value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
	}
	return value >>> 0;
});

function crc32(buffer) {
	let crc = 0xffffffff;
	for (const byte of buffer) {
		crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
	const length = Buffer.alloc(4);
	length.writeUInt32BE(data.length);
	const kind = Buffer.from(type, "ascii");
	const checksum = Buffer.alloc(4);
	checksum.writeUInt32BE(crc32(Buffer.concat([kind, data])));
	return Buffer.concat([length, kind, data, checksum]);
}

function encodePng(width, height, pixels) {
	const stride = width * 4;
	const raw = Buffer.alloc((stride + 1) * height);
	for (let y = 0; y < height; y += 1) {
		pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
	}
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header[8] = 8;
	header[9] = 6;
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		pngChunk("IHDR", header),
		pngChunk("IDAT", deflateSync(raw, { level: 9 })),
		pngChunk("IEND", Buffer.alloc(0)),
	]);
}

function findZlib(data, from, to) {
	for (let i = from; i + 1 < to; i += 1) {
		if (data[i] === 0x78 && data[i + 1] === 0x9c) return i;
	}
	throw new Error("Aseprite cel has no zlib stream");
}

function readCels(data) {
	const names = new Map();
	const cels = new Map();
	let layerIndex = 0;
	let firstFrame = true;
	let offset = 128;
	while (offset + 6 <= data.length) {
		const size = data.readUInt32LE(offset);
		const type = data.readUInt16LE(offset + 4);
		if (type === 0xf1fa) {
			const count = data.readUInt32LE(offset + 12);
			const frameCels = new Map();
			let position = offset + 16;
			for (let i = 0; i < count; i += 1) {
				const chunkSize = data.readUInt32LE(position);
				const chunkType = data.readUInt16LE(position + 4);
				const body = position + 6;
				if (chunkType === 0x2004) {
					const length = data.readUInt16LE(body + 16);
					names.set(
						layerIndex,
						data.toString("utf8", body + 18, body + 18 + length),
					);
					layerIndex += 1;
				}
				if (chunkType === 0x2005 && firstFrame) {
					const layer = data.readUInt16LE(body);
					const x = data.readInt16LE(body + 2);
					const y = data.readInt16LE(body + 4);
					const zlibStart = findZlib(data, body, position + chunkSize);
					const width = data.readUInt16LE(zlibStart - 4);
					const height = data.readUInt16LE(zlibStart - 2);
					const pixels = inflateSync(
						data.subarray(zlibStart, position + chunkSize),
					);
					frameCels.set(names.get(layer), { x, y, width, height, pixels });
				}
				position += chunkSize;
			}
			if (firstFrame) {
				for (const [name, cel] of frameCels) cels.set(name, cel);
				firstFrame = false;
			}
		}
		offset += size;
	}
	return cels;
}

function exportLayer(cel, width, height) {
	const pixels = Buffer.alloc(width * height * 4);
	const stride = cel.width * 4;
	for (let y = 0; y < cel.height; y += 1) {
		const target = ((cel.y + y) * width + cel.x) * 4;
		cel.pixels.copy(pixels, target, y * stride, (y + 1) * stride);
	}
	return pixels;
}

const cels = readCels(readFileSync(SOURCE));
const width = 576;
const height = 3584;
const files = [
	["tool_under", "Player_Tool_Under.png"],
	["tool_top", "Player_Tool_Top.png"],
];
for (const [layer, name] of files) {
	const cel = cels.get(layer);
	if (!cel) throw new Error(`Aseprite layer not found: ${layer}`);
	writeFileSync(
		new URL(name, OUTPUT),
		encodePng(width, height, exportLayer(cel, width, height)),
	);
}
