import { EnvelopeIcon } from "@heroicons/react/24/outline";

export const Footer = () => (
  <footer className="box-border h-[50px] bg-white py-[15px] text-center shadow-[0_0_5px_rgba(0,0,0,0.3)]">
    <p>
      Copyright © 2018 by skydown All Rights Reserved.
      <a
        href="mailto:star4899@naver.com"
        className="ml-[10px] inline-flex align-middle text-primary transition-colors hover:text-black"
        aria-label="mailto"
      >
        <EnvelopeIcon className="size-[19px]" aria-hidden="true" />
      </a>
    </p>
  </footer>
);
