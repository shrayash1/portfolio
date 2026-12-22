/** Motion is on for everyone, whatever the device asks for; only the visitor's own switch on the page turns it off. */
export const motionOff = () => { try { return localStorage.getItem("sp-motion") === "off"; } catch { return false; } };
