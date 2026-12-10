import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CHAT_COMMAND_IDS, COMMANDS } from "#lib/domain/chat-command.js";

const START = "<!-- commands:start -->";
const END = "<!-- commands:end -->";

function expectedTable(): string {
	const rows = [
		["Команда", "Алиас", "Действие"],
		...CHAT_COMMAND_IDS.map((id) => {
			const command = COMMANDS[id];
			return [
				`\`${command.usage}\``,
				`\`${command.aliasUsage}\``,
				command.description,
			];
		}),
	];
	const widths = [0, 1, 2].map((column) =>
		Math.max(...rows.map((row) => row[column].length)),
	);
	const line = (cells: string[]) =>
		`| ${cells.map((cell, column) => cell.padEnd(widths[column])).join(" | ")} |`;
	return [
		START,
		"",
		line(rows[0]),
		`| ${widths.map((width) => "-".repeat(width)).join(" | ")} |`,
		...rows.slice(1).map(line),
		END,
	].join("\n");
}

describe("command documentation", () => {
	it("lists every registered command from the registry", () => {
		const readme = readFileSync(resolve(process.cwd(), "README.md"), "utf8");
		const start = readme.indexOf(START);
		const end = readme.indexOf(END);
		if (start === -1 || end === -1) {
			throw new Error("README command markers are missing; add them");
		}
		expect(readme.slice(start, end + END.length)).toBe(expectedTable());
	});
});
