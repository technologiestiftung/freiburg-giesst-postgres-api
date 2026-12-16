-- Account type chosen at signup: private person, group or company.
CREATE TYPE public.account_type_enum AS ENUM ('private', 'group', 'company');

-- Nullable: existing users have no value yet.
ALTER TABLE public.profiles
  ADD COLUMN account_type public.account_type_enum;

-- Users may update their own account type (RLS update policy already exists).
GRANT UPDATE (account_type) ON public.profiles TO authenticated;

-- Take account type from signup metadata; invalid values become NULL
-- instead of failing the signup.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
	INSERT INTO public.profiles (id, username, account_type)
		VALUES(
			NEW.id,
			COALESCE(NEW.raw_user_meta_data ->> 'signup_username', REGEXP_REPLACE(NEW.email, '@.*?$', '')),
			CASE
				WHEN NEW.raw_user_meta_data ->> 'signup_account_type' IN ('private', 'group', 'company')
				THEN (NEW.raw_user_meta_data ->> 'signup_account_type')::public.account_type_enum
			END
		);
	RETURN new;
END;
$function$;