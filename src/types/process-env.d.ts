declare namespace NodeJS {
	interface ProcessEnv {
		ALLOWED_ORIGINS?: string;
		RESEND_API_KEY?: string;
		RESEND_FROM_EMAIL?: string;
	}
}

export {};
