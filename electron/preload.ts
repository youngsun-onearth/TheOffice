import { contextBridge, ipcRenderer } from "electron";
const methods = [
  "snapshot",
  "folder",
  "chooseHandoff",
  "setChatSize",
  "setWorkspaceLayout",
  "createDepartment",
  "updateDepartment",
  "deleteDepartment",
  "setDepartmentNote",
  "setErinNote",
  "setOwnerAppearance",
  "setOwnerLocation",
  "hire",
  "setModel",
  "setReasoningEffort",
  "setAccess",
  "refreshUsage",
  "send",
  "importAttachments",
  "revealAttachment",
  "queueMessage",
  "readWorkLog",
  "acknowledgeWorkResults",
  "readDepartmentTodo",
  "roleProfiles",
  "startTeam",
  "stopTeam",
  "instructTeam",
  "saveRoleProfile",
  "saveDepartmentTodo",
  "retire",
  "dismiss",
  "enterDepartment",
  "linkErin",
  "interrupt",
  "approve",
  "answerUserQuestion",
  "connect",
  "chooseCodex",
  "openProject",
  "openHandoff",
  "updateHandoff",
  "deleteHandoff",
  "openData",
] as const;
const api = Object.fromEntries(
  methods.map((name) => [
    name,
    async (...args: unknown[]) => {
      const result = await ipcRenderer.invoke(`office:${name}`, ...args);
      if (!result.ok) throw new Error(result.error);
      return result.value;
    },
  ]),
);
contextBridge.exposeInMainWorld("office", {
  ...api,
  subscribe: (callback: (value: unknown) => void) => {
    const listener = (_event: unknown, value: unknown) => callback(value);
    ipcRenderer.on("office:changed", listener);
    return () => ipcRenderer.removeListener("office:changed", listener);
  },
});
