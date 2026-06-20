import "next-auth";

declare module "next-auth" {
  interface User {
    role: "ADMIN";
  }

  interface Session {
    user: {
      id: string;
      role: "ADMIN";
      name?: string | null;
      email?: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "ADMIN";
  }
}
