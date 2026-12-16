-- Only append a suffix when ANOTHER profile already has the username.
-- The trigger runs on every UPDATE of profiles, and before this fix the row
-- itself matched the check, so changing any other column (e.g. account_type)
-- appended a random suffix to the user's unchanged username.
CREATE OR REPLACE FUNCTION public.username_append_uuid()
	RETURNS TRIGGER
	LANGUAGE plpgsql
	AS $function$
BEGIN
	IF EXISTS(
		SELECT
			1
		FROM
			public.profiles
		WHERE
			username = NEW.username
			AND id <> NEW.id) THEN
	NEW.username := NEW.username || '-' || TRIM(BOTH FROM SUBSTRING(
		LEFT(extensions.uuid_generate_v4()::text, 8), 1, 6));
END IF;
	RETURN NEW;
END;
$function$;
