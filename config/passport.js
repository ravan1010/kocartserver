import passport from "passport";
import Google from 'passport-google-oauth20'
const GoogleStrategy = Google.Strategy;
import dotenv from 'dotenv'
import Admin from "../models/Admin.js";
import Subscription from "../models/Subscription.js"
import Employee from "../models/Employee.js";
import AdminMail from "../models/AdminMail.js";
dotenv.config()

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${process.env.DOMAIN}/auth/google/callback` || process.env.GOOGLE_CALLBACK_URL,
      passReqToCallback: true, // Important
    },
    async (req, accessToken, refreshToken, profile, done) => {


      try {
        const role = req.query.state;

        let account;

        const email = profile.emails?.[0]?.value;

        if (!email) {
          return done(new Error("Google email not available"), null);
        }

        if (role === "admin") {

          const CheckMail = await AdminMail.findOne({ email });

          if(CheckMail){

          account = await Admin.findOne({ email });

          // New admin registration
          if (!account) {

            account = await Admin.create({
              name: profile.displayName,
              email,
              googleId: profile.id,
              profileImage: profile.photos?.[0]?.value,
            });

            // Start 28-day free trial
            const start = new Date();

            const end = new Date(start);
            end.setDate(end.getDate() + 28);

            await Subscription.create({
              adminId: account._id,
              plan: "FREE_TRIAL",
              status: "TRIAL",
              startDate: start,
              endDate: end,
            });
          } 

          // Check account status
          // if (!account.isActive) {
          //   return done(null, false, {
          //     message: "Account disabled",
          //   });
          // }

          return done(null, account);

        } else {
          return done(new Error("you can't login with this mail"), null)
        }


        } else if (role === "employee") {

          account = await Employee.findOne({ email });

          if (!account) {

            account = await Employee.create({
              name: profile.displayName,
              email,
              googleId: profile.id,
              profileImage: profile.photos?.[0]?.value,
            });

            return done(null, account);
          }

        } else {
          return done(new Error("Invalid account role"), null);
        }

        return done(null, account);

      } catch (error) {
        return done(error, null);
      }

    }

  )
);  