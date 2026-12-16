import {
	supabaseAnonClient,
	supabaseServiceRoleClient,
} from "../src/supabase-client";
import { deleteUsers } from "./helper";

async function createUser(
	email: string,
	password: string,
	metadata?: Record<string, unknown>,
): Promise<string> {
	const { data, error } = await supabaseServiceRoleClient.auth.admin.createUser(
		{
			email,
			password,
			email_confirm: true,
			user_metadata: metadata,
		},
	);
	if (!data.user || error) {
		throw new Error(`Failed to create ${email}`);
	}
	return data.user.id;
}

async function getProfile(userId: string) {
	const { data, error } = await supabaseServiceRoleClient
		.from("profiles")
		.select("username, account_type")
		.eq("id", userId)
		.single();
	if (error) {
		throw error;
	}
	return data;
}

describe("profiles account_type", () => {
	const userIds: string[] = [];

	afterAll(async () => {
		await supabaseAnonClient.auth.signOut();
		await deleteUsers(userIds);
	});

	it("should set account_type and username from signup metadata", async () => {
		const id = await createUser("group@test.com", "password1", {
			signup_username: "testgroup",
			signup_account_type: "group",
		});
		userIds.push(id);

		const profile = await getProfile(id);
		expect(profile.account_type).toBe("group");
		expect(profile.username).toBe("testgroup");
	});

	it("should set account_type to null for an invalid value without failing signup", async () => {
		const id = await createUser("invalid@test.com", "password1", {
			signup_account_type: "foo",
		});
		userIds.push(id);

		const profile = await getProfile(id);
		expect(profile.account_type).toBeNull();
		expect(profile.username).toBe("invalid");
	});

	it("should set account_type to null when no metadata is given", async () => {
		const id = await createUser("nometa@test.com", "password1");
		userIds.push(id);

		const profile = await getProfile(id);
		expect(profile.account_type).toBeNull();
	});

	it("should let a user update their own account_type", async () => {
		const id = await createUser("private@test.com", "password1", {
			signup_account_type: "private",
		});
		userIds.push(id);

		const { error: loginError } =
			await supabaseAnonClient.auth.signInWithPassword({
				email: "private@test.com",
				password: "password1",
			});
		expect(loginError).toBeNull();

		const { error } = await supabaseAnonClient
			.from("profiles")
			.update({ account_type: "company" })
			.eq("id", id);
		expect(error).toBeNull();

		const profile = await getProfile(id);
		expect(profile.account_type).toBe("company");
		// username_check_trigger must not treat the own row as a duplicate
		expect(profile.username).toBe("private");
	});

	it("should reject an invalid account_type on update", async () => {
		const id = userIds[3]; // private@test.com, still logged in

		const { error } = await supabaseAnonClient
			.from("profiles")
			// @ts-expect-error invalid enum value on purpose
			.update({ account_type: "foo" })
			.eq("id", id);
		expect(error).not.toBeNull();
		expect(error!.code).toBe("22P02"); // invalid input value for enum

		const profile = await getProfile(id);
		expect(profile.account_type).toBe("company");
	});

	it("should not let a user update another user's account_type", async () => {
		const otherId = userIds[0]; // group@test.com

		const { error } = await supabaseAnonClient
			.from("profiles")
			.update({ account_type: "private" })
			.eq("id", otherId);
		expect(error).toBeNull(); // RLS filters the row, no error

		const profile = await getProfile(otherId);
		expect(profile.account_type).toBe("group");
	});
});
