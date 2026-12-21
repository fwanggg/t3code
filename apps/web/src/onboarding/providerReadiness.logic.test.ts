import {
  DEFAULT_SERVER_SETTINGS,
  ProviderDriverKind,
  ProviderInstanceId,
  type ServerProvider,
} from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  getOnboardingProviderState,
  resolveOnboardingProviderLoginCommand,
  terminalSignInNextStep,
} from "./providerReadiness.logic";

const readyCodex: ServerProvider = {
  instanceId: ProviderInstanceId.make("codex"),
  driver: ProviderDriverKind.make("codex"),
  enabled: true,
  installed: true,
  version: "1.0.0",
  status: "ready",
  auth: { status: "unknown" },
  checkedAt: "2026-08-23T00:00:00.000Z",
  models: [],
  slashCommands: [],
  skills: [],
};

describe("getOnboardingProviderState", () => {
  it("treats authenticated providers as ready only when their provider status is ready", () => {
    expect(getOnboardingProviderState({ ...readyCodex, auth: { status: "authenticated" } })).toBe(
      "ready",
    );
    expect(
      getOnboardingProviderState({
        ...readyCodex,
        auth: { status: "authenticated" },
        status: "error",
      }),
    ).toBe("attention");
    expect(
      getOnboardingProviderState({
        ...readyCodex,
        auth: { status: "authenticated" },
        status: "warning",
      }),
    ).toBe("attention");
  });

  it("offers sign-in only when the server reports an authentication failure", () => {
    expect(
      getOnboardingProviderState({
        ...readyCodex,
        status: "error",
        auth: { status: "unauthenticated" },
      }),
    ).toBe("signIn");
    expect(getOnboardingProviderState({ ...readyCodex, status: "error" })).toBe("attention");
    expect(getOnboardingProviderState({ ...readyCodex, status: "warning" })).toBe("attention");
  });

  it("offers installation only when an enabled provider is missing", () => {
    expect(getOnboardingProviderState({ ...readyCodex, installed: false, status: "error" })).toBe(
      "install",
    );
  });
});

describe("resolveOnboardingProviderLoginCommand", () => {
  it("quotes a Codex path with spaces for PowerShell", () => {
    expect(
      resolveOnboardingProviderLoginCommand(
        readyCodex,
        {
          ...DEFAULT_SERVER_SETTINGS,
          providerInstances: {
            [ProviderInstanceId.make("codex")]: {
              driver: ProviderDriverKind.make("codex"),
              config: {
                binaryPath: "C:\\Program Files\\Codex & Tools\\codex.exe",
              },
            },
          },
        },
        "windows",
      ),
    ).toBe("& 'C:\\Program Files\\Codex & Tools\\codex.exe' login --device-auth");
  });

  // Shako build: the agents that sign in in the welcome page's terminal.
  it.each([
    ["kiro", undefined, "kiro-cli login --use-device-flow"],
    ["kiro", "/opt/kiro/kiro-cli", "/opt/kiro/kiro-cli login --use-device-flow"],
    ["opencode", undefined, "opencode auth login"],
    ["opencode", "/opt/Open Code/opencode", "'/opt/Open Code/opencode' auth login"],
    ["pi", undefined, "pi"],
    ["pi", "  ", "pi"],
    ["cursor", undefined, null],
  ])("gives %s with binary path %s the command %s", (driver, binaryPath, expectedCommand) => {
    const instanceId = ProviderInstanceId.make(driver);
    expect(
      resolveOnboardingProviderLoginCommand(
        { ...readyCodex, instanceId, driver: ProviderDriverKind.make(driver) },
        {
          ...DEFAULT_SERVER_SETTINGS,
          providerInstances: {
            [instanceId]: {
              driver: ProviderDriverKind.make(driver),
              ...(binaryPath === undefined ? {} : { config: { binaryPath } }),
            },
          },
        },
        "linux",
      ),
    ).toBe(expectedCommand);
  });
});

describe("terminalSignInNextStep", () => {
  it("tells Pi users to type /login, and adds nothing for a command that signs in alone", () => {
    expect(terminalSignInNextStep("pi")).toBe(
      "In Pi, type /login and sign in. Then press Ctrl+D to close Pi.",
    );
    expect(["kiro", "opencode", "claudeAgent", "codex"].map(terminalSignInNextStep)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});
