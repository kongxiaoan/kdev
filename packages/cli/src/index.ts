#!/usr/bin/env node
import { Command } from "commander";
// Read at runtime so package.json stays outside rootDir; resolves to packages/cli/package.json.
const { version } = require("../package.json") as { version: string };

const program = new Command();

program
  .name("kdev")
  .description("One architecture for every mobile project: iOS, Android, Flutter and React Native.")
  .version(version, "-v, --version")
  .showHelpAfterError();

/** Registers a command that exists in the design but is not built yet. */
function planned(cmd: Command): Command {
  return cmd.action(() => {
    const name = cmd.parent && cmd.parent !== program ? `${cmd.parent.name()} ${cmd.name()}` : cmd.name();
    console.error(`kdev ${name} is not implemented yet. See https://github.com/kongxiaoan/kdev/blob/main/docs/DESIGN.md`);
    process.exitCode = 1;
  });
}

// Project
const create = program.command("create").description("Create a project");
planned(
  create
    .command("app")
    .description("Create a multi-platform mobile app")
    .option("--name <name>", "project name")
    .option("--package <id>", "package name / bundle id, e.g. com.example.shop")
    .option("--platforms <list>", "comma-separated: ios,android,flutter,rn"),
);
planned(program.command("upgrade").description("Migrate the project to newer templates and conventions"));

// Structure
const mod = program.command("module").description("Manage modules");
planned(mod.command("create <name>").description("Create a module on every platform"));
planned(mod.command("add <source>").description("Add an existing module (npm package, git URL or path)"));
planned(mod.command("remove <name>").description("Remove a module"));
planned(mod.command("list").description("List modules and their dependencies"));
planned(program.command("add <role> <name>").description("Add a feature, screen, usecase or repository"));
planned(program.command("apply <spec>").description("Generate code on every platform from a feature spec"));

// Run & publish
planned(program.command("devices").description("List connected devices and simulators"));
planned(
  program
    .command("run")
    .description("Build, install and launch on a device or simulator")
    .option("--device [id]", "target device")
    .option("--platform <platform>", "ios or android"),
);
planned(program.command("install <file>").description("Install an apk, aab or ipa on a device"));
planned(program.command("build").description("Build the app").option("--release", "release build"));
planned(program.command("publish").description("Publish a build").option("--channel <channel>", "e.g. testflight, play-internal"));

// Conventions & AI
planned(program.command("plan <request>").description("Let the agent propose tiers, structure and names for a feature"));
planned(program.command("where <name>").description("Show where a class or test case lives on every platform"));
planned(program.command("related <target>").description("Show upstream, downstream and tests of a file or class"));
planned(program.command("test [target]").description("Run tests for a class or test case on every platform"));
planned(program.command("check").description("Check layers, names and cross-platform consistency"));
planned(program.command("mcp").description("Start the MCP server for coding agents"));

// Environment
planned(program.command("doctor").description("Check the development environment").option("--fix", "try to fix problems"));
planned(program.command("config").description("Show or change configuration"));

program.parseAsync(process.argv);
