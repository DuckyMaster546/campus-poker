import { describe, expect, it } from "vitest";
import {
  deriveDisplayNameFromEmail,
  matchCampusByDomain,
  resolveEduEmail,
} from "../eduDomain";

describe("eduDomain resolver", () => {
  it("resolves UCLA exact and subdomain .edu addresses", () => {
    const gUcla = resolveEduEmail("  Daksh@G.UCLA.EDU ");
    expect(gUcla.valid).toBe(true);
    expect(gUcla.normalizedEmail).toBe("daksh@g.ucla.edu");
    expect(gUcla.domain).toBe("g.ucla.edu");
    expect(gUcla.isEdu).toBe(true);
    expect(gUcla.campus).toBe("ucla");
    expect(gUcla.campusName).toBe("UCLA");
    expect(gUcla.error).toBeNull();

    const directUcla = resolveEduEmail("bruin@ucla.edu");
    expect(directUcla.valid).toBe(true);
    expect(directUcla.campus).toBe("ucla");

    const csUcla = resolveEduEmail("player@cs.ucla.edu");
    expect(csUcla.valid).toBe(true);
    expect(csUcla.campus).toBe("ucla");
  });

  it("resolves USC, UC Berkeley, and Stanford including subdomains", () => {
    expect(resolveEduEmail("trojan@usc.edu").campus).toBe("usc");
    expect(resolveEduEmail("trojan@marshall.usc.edu").campus).toBe("usc");
    expect(resolveEduEmail("bear@berkeley.edu").campus).toBe("berkeley");
    expect(resolveEduEmail("bear@eecs.berkeley.edu").campus).toBe("berkeley");
    expect(resolveEduEmail("cardinal@stanford.edu").campus).toBe("stanford");
    expect(resolveEduEmail("cardinal@cs.stanford.edu").campus).toBe("stanford");
  });

  it("rejects personal non-.edu domains with a helpful message", () => {
    const gmail = resolveEduEmail("daksh@gmail.com");
    expect(gmail.valid).toBe(false);
    expect(gmail.isEdu).toBe(false);
    expect(gmail.campus).toBeNull();
    expect(gmail.error).toContain(".edu");
  });

  it("rejects spoofed domains that do not end with the campus root", () => {
    expect(matchCampusByDomain("fakeucla.edu")).toBeNull();
    expect(matchCampusByDomain("ucla.edu.evil.com")).toBeNull();
    const fake = resolveEduEmail("user@fakeucla.edu");
    expect(fake.valid).toBe(false);
    expect(fake.isEdu).toBe(true);
    expect(fake.campus).toBeNull();
  });

  it("distinguishes unsupported .edu domains from invalid emails", () => {
    const mit = resolveEduEmail("student@mit.edu");
    expect(mit.valid).toBe(false);
    expect(mit.isEdu).toBe(true);
    expect(mit.campus).toBeNull();
    expect(mit.error).toContain("Supported campuses");

    const malformed = resolveEduEmail("not-an-email");
    expect(malformed.valid).toBe(false);
    expect(malformed.isEdu).toBe(false);
    expect(malformed.error).toContain("valid email");
  });

  it("derives a clean display name from email local part", () => {
    expect(deriveDisplayNameFromEmail("daksh.jain@g.ucla.edu")).toBe("Daksh");
    expect(deriveDisplayNameFromEmail("maya_k@usc.edu")).toBe("Maya");
    expect(deriveDisplayNameFromEmail("")).toBe("Player");
  });
});
