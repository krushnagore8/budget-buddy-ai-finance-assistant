import { SignIn } from "@clerk/nextjs";

export default function Page() {
  return (
    <SignIn
      localization={{
        signIn: {
          start: {
            title: "Sign in to Budget Buddy",
          },
        },
      }}
    />
  );
}
